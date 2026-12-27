import { getDb } from '../data/db'
import { inspectGameFile, isHttpUrl } from './inspect'
import { canStoreBytes, deleteStoredBlob, putStoredBlob } from './storage'
import type { CatalogSlotAttachment, EmulationGame } from './types'
import { MAX_GAME_IMPORT_BYTES } from './types'

const SLOT_KEY = 'emu-catalog-slots'

export async function listSlotAttachments(): Promise<Record<string, CatalogSlotAttachment>> {
  const value = await (await getDb()).get('kv', SLOT_KEY)
  return value && typeof value === 'object' ? (value as Record<string, CatalogSlotAttachment>) : {}
}

async function saveSlotAttachments(slots: Record<string, CatalogSlotAttachment>): Promise<void> {
  await (await getDb()).put('kv', slots, SLOT_KEY)
}

export function applySlotAttachment(game: EmulationGame, slot?: CatalogSlotAttachment): EmulationGame {
  if (!slot) {
    if (game.requiresGameFiles || game.requiresAuthorizedUrl) {
      return { ...game, attached: false, playable: false }
    }
    return game
  }
  const attached = Boolean(slot.blobId || slot.sourceUrl)
  return {
    ...game,
    blobId: slot.blobId || game.blobId,
    format: slot.format || game.format,
    sourceUrl: slot.sourceUrl || game.sourceUrl,
    content: slot.sourceUrl || game.content,
    launchMode: slot.launchMode || game.launchMode,
    attached,
    playable: attached,
    license: slot.blobId ? 'user-upload' : slot.sourceUrl ? 'user-authorized-url' : game.license,
  }
}

export async function attachCatalogFiles(game: EmulationGame, file: File): Promise<CatalogSlotAttachment> {
  if (file.size <= 0 || file.size > MAX_GAME_IMPORT_BYTES) throw new Error('Arquivo de jogo inválido ou grande demais para a cota do navegador')
  if (!(await canStoreBytes(file.size))) throw new Error('Não há espaço suficiente no armazenamento do navegador')
  let format = file.name.split('.').pop()?.toLowerCase() || 'bin'
  try {
    const match = await inspectGameFile(file)
    format = match.format
  } catch {
    /* catalog slots accept the user's own archive even when the extension is generic */
  }
  const blobId = `emu-slot:${game.id}`
  await putStoredBlob(blobId, file)
  const slots = await listSlotAttachments()
  const next = { ...slots[game.id], blobId, format, fileName: file.name }
  slots[game.id] = next
  await saveSlotAttachments(slots)
  return next
}

export async function attachCatalogUrl(
  game: EmulationGame,
  url: string,
  launchMode: 'embed' | 'external' = 'embed',
): Promise<CatalogSlotAttachment> {
  if (!isHttpUrl(url)) throw new Error('Use uma URL http ou https autorizada')
  const slots = await listSlotAttachments()
  const next = { ...slots[game.id], sourceUrl: url, launchMode }
  slots[game.id] = next
  await saveSlotAttachments(slots)
  return next
}

export async function clearCatalogSlot(gameId: string): Promise<void> {
  const slots = await listSlotAttachments()
  const current = slots[gameId]
  if (current?.blobId) await deleteStoredBlob(current.blobId)
  delete slots[gameId]
  await saveSlotAttachments(slots)
}
