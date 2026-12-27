import { getDb } from '../data/db'
import { useClock } from '../os/clock/store'
import { useVfs } from '../os/vfs/store'
import { sanitizeFileName } from '../shared/sanitize'
import { prepareDiscImage } from './disc'
import { inspectGameFile, isHttpUrl, matchFileName } from './inspect'
import { canStoreBytes, deleteStoredBlob, getStoredBlob, putStoredBlob, requestPersistentStorage } from './storage'
import { extractZipEntry, listZipEntriesFromBlob } from './zip'
import type { EmulationFamily, EmulationGame, EmulationImportMeta, EmulationUrlDraft } from './types'
import { familyForEngine, MAX_COVER_IMPORT_BYTES, MAX_GAME_IMPORT_BYTES, runtimeForEngine } from './types'
import { isRetiredGameName, retireNamedGames } from './retire'

const USER_GAMES_KEY = 'emu-user-games'
const SYSTEM_DISK_KEY = 'emu-system-disk'
const SYSTEM_DISK_BLOB = 'emu-system-disk-blob'

export function engineForFile(name: string) {
  if (name.toLowerCase().endsWith('.zip')) {
    return {
      engine: 'jsdos' as const,
      system: 'dos',
      platform: 'MS-DOS',
      format: 'zip',
      limitations: 'ZIP: o importador lê o diretório interno e escolhe o motor.',
      playable: true,
    }
  }
  return matchFileName(name)
}

export function isAllowedGameImport(file: File): boolean {
  if (file.size <= 0 || file.size > MAX_GAME_IMPORT_BYTES) return false
  return file.name.toLowerCase().endsWith('.zip') || file.name.toLowerCase().endsWith('.mpq') || matchFileName(file.name) !== null
}

export function isAllowedCoverImport(file: File): boolean {
  if (file.size <= 0 || file.size > MAX_COVER_IMPORT_BYTES) return false
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name)
}

export function isDiscInstallName(name: string): boolean {
  return /\.(iso|mdx|mds)$/i.test(name) || name.toLowerCase().endsWith('.zip')
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

async function readBlobDataUrl(blobId: string): Promise<string | null> {
  const record = await (await getDb()).get('blobs', blobId)
  if (record?.data) return record.data
  if (record?.blob) {
    const bytes = new Uint8Array(await record.blob.arrayBuffer())
    const mime = record.blob.type || 'image/png'
    return `data:${mime};base64,${bytesToBase64(bytes)}`
  }
  return null
}

function withFamily(game: EmulationGame): EmulationGame {
  return {
    ...game,
    platform: game.platform || game.system,
    family: game.family || familyForEngine(game.engine),
  }
}

export async function listUserGames(): Promise<EmulationGame[]> {
  const value = await (await getDb()).get('kv', USER_GAMES_KEY)
  const games = (Array.isArray(value) ? (value as EmulationGame[]) : []).filter((game) => !isRetiredGameName(game.title))
  return Promise.all(
    games.map(async (game) =>
      withFamily({
        ...game,
        cover: game.coverBlobId ? ((await readBlobDataUrl(game.coverBlobId)) ?? undefined) : game.cover,
      }),
    ),
  )
}

async function saveUserGames(games: EmulationGame[]): Promise<void> {
  const stored = games.map((game) => {
    const { cover, ...rest } = game
    return game.coverBlobId ? rest : { ...rest, cover }
  })
  await (await getDb()).put('kv', stored, USER_GAMES_KEY)
}

async function storeCover(id: string, cover: File): Promise<string> {
  if (!isAllowedCoverImport(cover)) throw new Error('A capa precisa ser PNG, JPG, WEBP, GIF ou SVG de até 4 MB')
  const coverBlobId = `emu-cover:${id}`
  const coverBytes = new Uint8Array(await cover.arrayBuffer())
  const mime = cover.type || 'image/png'
  await (await getDb()).put('blobs', { id: coverBlobId, data: `data:${mime};base64,${bytesToBase64(coverBytes)}` })
  return coverBlobId
}

function pinGame(game: EmulationGame): string {
  if (isRetiredGameName(game.title)) return ''
  if (!useVfs.getState().nodes.desktop) return game.desktopId || ''
  return useVfs.getState().pinGameShortcut(game.title, useClock.getState().currentDateString(), game.id, game.coverBlobId)
}

function isDiscFormat(format?: string): boolean {
  return Boolean(format && /(^|zip-)(iso|mdx)$/i.test(format))
}

async function discPayloadFromBlob(blob: Blob): Promise<Blob> {
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer())
  const isZip = head[0] === 0x50 && head[1] === 0x4b
  if (!isZip) return blob
  const entries = await listZipEntriesFromBlob(blob)
  const inner = entries.find((entry) => /\.(mdx|iso|img|ima)$/i.test(entry.name))
  if (!inner) throw new Error('O ZIP não contém ISO, MDX ou IMG para montar')
  return extractZipEntry(blob, inner.name)
}

async function convertStoredDisc(blob: Blob): Promise<{ blob: Blob; limitations: string; windowsInstaller: boolean }> {
  const prepared = await prepareDiscImage(await discPayloadFromBlob(blob))
  return { blob: prepared.iso, limitations: prepared.limitations, windowsInstaller: prepared.windowsInstaller }
}

async function waitForDesktop(): Promise<void> {
  for (let i = 0; i < 40; i++) {
    if (useVfs.getState().nodes.desktop) return
    await new Promise((resolve) => window.setTimeout(resolve, 50))
  }
}

export async function prepareUserLibrary(): Promise<void> {
  await requestPersistentStorage()
  await waitForDesktop()
  await retireNamedGames()
  const games = await listUserGames()
  let changed = false
  const next: EmulationGame[] = []
  for (const game of games) {
    let current = game
    if (game.blobId && isDiscFormat(game.format) && game.format !== 'iso') {
      const source = await getStoredBlob(game.blobId)
      if (source) {
        try {
          const converted = await convertStoredDisc(source)
          await putStoredBlob(game.blobId, converted.blob)
          current = {
            ...game,
            format: 'iso',
            playable: true,
            windowsInstaller: converted.windowsInstaller,
            limitations: converted.limitations,
          }
          changed = true
        } catch (err) {
          current = {
            ...game,
            playable: false,
            limitations: err instanceof Error ? err.message : 'Falha ao converter a imagem de disco',
          }
          changed = true
        }
      }
    }
    if (current.windowsInstaller) {
      const limitations =
        'CD de PC convertido para ISO. SETUP.EXE é um programa Windows e não abre sozinho. Este atalho não inicia o ReactOS. Anexe na biblioteca um disco Windows que você possui.'
      if (current.limitations !== limitations) {
        current = { ...current, limitations }
        changed = true
      }
    }
    const desktopId = pinGame(current)
    if (desktopId && current.desktopId !== desktopId) {
      current = { ...current, desktopId }
      changed = true
    }
    next.push(current)
  }
  if (changed) await saveUserGames(next)
}

export async function importUserGame(file: File, meta: EmulationImportMeta = {}): Promise<EmulationGame> {
  if (isRetiredGameName(file.name) || isRetiredGameName(meta.title || '')) {
    throw new Error('Este título foi removido da biblioteca.')
  }
  if (!isAllowedGameImport(file)) throw new Error('Arquivo de jogo não suportado ou grande demais')
  if (!(await canStoreBytes(file.size))) throw new Error('Não há espaço suficiente no armazenamento do navegador')
  const mapped = await inspectGameFile(file)
  const safe = sanitizeFileName(file.name) || 'jogo.bin'
  const id = `user-${Date.now().toString(36)}`
  const blobId = `emu-blob:${id}`
  let payload: Blob = file
  if (file.name.toLowerCase().endsWith('.zip') && mapped.innerFile && mapped.engine !== 'jsdos') {
    payload = await extractZipEntry(file, mapped.innerFile)
  }
  let format = mapped.format
  let limitations = meta.limitations || mapped.limitations
  let playable = mapped.playable
  let windowsInstaller = false
  if (isDiscFormat(mapped.format) || /\.(iso|mdx)$/i.test(mapped.innerFile || file.name)) {
    const converted = await convertStoredDisc(payload)
    payload = converted.blob
    format = 'iso'
    limitations = meta.limitations || converted.limitations
    playable = true
    windowsInstaller = converted.windowsInstaller
  }
  await putStoredBlob(blobId, payload)

  const coverBlobId = meta.cover ? await storeCover(id, meta.cover) : undefined
  const game: EmulationGame = {
    id,
    title: (meta.title || safe.replace(/\.[^.]+$/, '')).trim() || 'Jogo importado',
    engine: mapped.engine,
    system: mapped.system,
    platform: meta.platform || mapped.platform,
    year: meta.year,
    content: '',
    core: mapped.core,
    license: 'user-upload',
    saves: playable && mapped.engine !== 'ruffle' && mapped.engine !== 'iframe',
    input: ['keyboard', 'mouse', 'gamepad'],
    user: true,
    blobId,
    coverBlobId,
    format,
    limitations,
    playable,
    launchMode: 'embed',
    family: familyForEngine(mapped.engine),
    runtime: runtimeForEngine(mapped.engine),
    windowsInstaller,
  }
  const desktopId = pinGame(game)
  game.desktopId = desktopId
  const games = await listUserGames()
  games.push(game)
  await saveUserGames(games)
  return (await listUserGames()).find((item) => item.id === id) ?? game
}

function engineForFamily(family: EmulationFamily): EmulationGame['engine'] {
  if (family === 'wasm') return 'wasm'
  if (family === 'stream') return 'stream'
  return 'iframe'
}

export async function registerUserUrl(draft: EmulationUrlDraft): Promise<EmulationGame> {
  if (isRetiredGameName(draft.title)) throw new Error('Este título foi removido da biblioteca.')
  if (!draft.title.trim()) throw new Error('Informe o nome do jogo ou aplicativo')
  if (!isHttpUrl(draft.url)) throw new Error('Use uma URL http ou https autorizada')
  const family = draft.family || 'web'
  const id = `url-${Date.now().toString(36)}`
  const coverBlobId = draft.cover ? await storeCover(id, draft.cover) : undefined
  const game: EmulationGame = {
    id,
    title: draft.title.trim(),
    engine: engineForFamily(family),
    system: family === 'stream' ? 'remote' : family === 'wasm' ? 'browser' : 'web',
    platform: draft.platform || (family === 'wasm' ? 'WASM' : family === 'stream' ? 'Streaming' : 'Web'),
    year: draft.year,
    content: draft.url,
    sourceUrl: draft.url,
    license: 'user-authorized-url',
    saves: false,
    input: ['keyboard', 'mouse', 'gamepad'],
    user: true,
    coverBlobId,
    format: 'url',
    family,
    limitations:
      draft.limitations ||
      (draft.launchMode === 'external'
        ? 'Abre em janela externa porque a incorporação não foi autorizada ou não é suportada.'
        : 'Tenta incorporar por iframe. Se o site bloquear, use a janela externa.'),
    playable: true,
    launchMode: draft.launchMode,
  }
  game.desktopId = pinGame(game)
  const games = await listUserGames()
  games.push(game)
  await saveUserGames(games)
  return (await listUserGames()).find((item) => item.id === id) ?? game
}

export async function updateUserGame(
  id: string,
  patch: Partial<Pick<EmulationGame, 'title' | 'year' | 'platform' | 'limitations' | 'launchMode' | 'content' | 'sourceUrl' | 'family'>>,
): Promise<void> {
  const games = await listUserGames()
  const next = games.map((game) => (game.id === id ? { ...game, ...patch } : game))
  await saveUserGames(next)
  const updated = next.find((game) => game.id === id)
  if (updated?.desktopId && patch.title) useVfs.getState().rename(updated.desktopId, patch.title)
}

export async function updateUserCover(id: string, cover: File): Promise<EmulationGame> {
  const coverBlobId = await storeCover(id, cover)
  const games = await listUserGames()
  const next = games.map((game) => (game.id === id ? { ...game, coverBlobId } : game))
  await saveUserGames(next)
  const updated = (await listUserGames()).find((game) => game.id === id)
  if (!updated) throw new Error('Jogo não encontrado')
  if (updated.desktopId) useVfs.getState().setIcon(updated.desktopId, coverBlobId)
  else updated.desktopId = pinGame(updated)
  await saveUserGames((await listUserGames()).map((game) => (game.id === id ? { ...game, desktopId: updated.desktopId, coverBlobId } : game)))
  return (await listUserGames()).find((game) => game.id === id) ?? updated
}

export async function removeUserGame(id: string): Promise<void> {
  const games = await listUserGames()
  const target = games.find((game) => game.id === id)
  await saveUserGames(games.filter((game) => game.id !== id))
  if (target?.blobId) await deleteStoredBlob(target.blobId)
  if (target?.coverBlobId) await (await getDb()).delete('blobs', target.coverBlobId)
  if (target?.desktopId) useVfs.getState().recycle(target.desktopId)
}

export async function storeSystemDisk(file: File): Promise<void> {
  if (file.size <= 0 || file.size > MAX_GAME_IMPORT_BYTES) throw new Error('Disco de sistema inválido ou grande demais')
  if (!(await canStoreBytes(file.size))) throw new Error('Não há espaço suficiente no armazenamento do navegador')
  let payload: Blob = file
  if (/\.(iso|mdx)$/i.test(file.name)) payload = (await prepareDiscImage(file)).iso
  await putStoredBlob(SYSTEM_DISK_BLOB, payload)
  await (await getDb()).put('kv', { name: file.name, size: payload.size }, SYSTEM_DISK_KEY)
}

export async function loadSystemDisk(): Promise<{ name: string; size: number } | null> {
  const value = await (await getDb()).get('kv', SYSTEM_DISK_KEY)
  if (!value || typeof value !== 'object') return null
  const record = value as { name?: string; size?: number }
  return record.name ? { name: record.name, size: record.size ?? 0 } : null
}

export async function clearSystemDisk(): Promise<void> {
  await (await getDb()).delete('kv', SYSTEM_DISK_KEY)
  await deleteStoredBlob(SYSTEM_DISK_BLOB)
}
