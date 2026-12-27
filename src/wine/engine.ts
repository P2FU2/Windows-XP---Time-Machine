import { launchApp } from '../apps/launch'
import { useWindows } from '../os/window-manager/store'
import { cascadeOffset } from '../os/window-manager/store'
import {
  WINE_DOWNLOADS,
  WINE_DRIVE_C,
  WINE_PREFIX,
  WINE_ROOT,
  WINE_STORE,
  WINE_WISP,
  guestPathFromDos,
  wineDosPath,
  wineSpawnArgv,
} from './paths'
import { readWineConsent } from './consent'

export interface WineProgress {
  phase: 'idle' | 'download' | 'boot' | 'ready' | 'failed'
  message: string
  done: number
  total: number
}

export interface WineGuestHandle {
  id: string
  title: string
  width: number
  height: number
  canvas: HTMLCanvasElement
  decorations: 'host' | 'client' | 'none'
  kind: 'toplevel' | 'popup' | 'subsurface'
  x: number
  y: number
  placed: boolean
  parentId: string | null
  close: () => void
  focus: () => void
  resize: (width: number, height: number) => void
  place: (x: number, y: number) => void
  setMaximized: (maximized: boolean, width: number, height: number) => void
}

interface GuestWindowLike extends EventTarget {
  canvas: HTMLCanvasElement
  kind: 'toplevel' | 'popup' | 'subsurface'
  title: string
  width: number
  height: number
  decorations: 'host' | 'client' | 'none'
  placed: boolean
  x: number
  y: number
  parent: GuestWindowLike | null
  close: () => void
  focus: () => void
  resize: (width: number, height: number) => void
  place: (x: number, y: number) => void
  setStates: (states: { maximized?: boolean; fullscreen?: boolean; resizing?: boolean }, width?: number, height?: number) => void
}

interface HostWindowsLike extends EventTarget {
  env: Record<string, string>
  setOutputSize: (width: number, height: number, scale?: number) => void
  windows: () => GuestWindowLike[]
}

interface FsLike {
  addTar: (src: Uint8Array | null, options?: { lazy?: unknown; xattrs?: unknown }) => Promise<unknown>
  addFiles: (files: Record<string, Uint8Array>) => Promise<unknown>
  setLazySource: (module: URL, options: { data: Record<string, string> }) => void
  lazyPort?: EventTarget & { start: () => void; postMessage: (data: unknown) => void }
  readFile: (path: string) => Promise<Uint8Array>
  writeFile: (path: string, data: Uint8Array | string) => Promise<void>
  stat: (path: string) => Promise<{ type: string; size: number }>
  readdir: (path: string) => Promise<{ name: string; type: string }[]>
  mkdir: (path: string, options?: { recursive?: boolean }) => Promise<void>
  rm: (path: string, options?: { recursive?: boolean; force?: boolean }) => Promise<void>
}

interface SystemLike extends EventTarget {
  boot: () => Promise<void>
  spawn: (argv: string[], options?: { env?: Record<string, string>; cwd?: string }) => {
    stdout: ReadableStream<Uint8Array> | null
    stderr: ReadableStream<Uint8Array> | null
    exited: Promise<{ code: number; signal: string | null }>
    kill: (signal?: string) => void
  }
  describe: () => { phase: string; processes: { pid: number | null; argv: string[] }[]; memory: { kernel: number } }
  sync: () => Promise<void>
  shutdown: () => Promise<void>
  signal?: (name: string, sig: string) => Promise<unknown>
  network: unknown
  state: { phase: string; error: string | null }
}

interface SpawnHandle {
  stdout: ReadableStream<Uint8Array> | null
  stderr: ReadableStream<Uint8Array> | null
  exited: Promise<{ code: number; signal: string | null }>
  kill: (signal?: string) => void
}

interface WineRuntime {
  system: SystemLike
  fs: FsLike
  windows: HostWindowsLike
  env: Record<string, string>
  audio: { ready: Promise<unknown> } | null
}

type ProgressFn = (progress: WineProgress) => void

const guests = new Map<string, GuestWindowLike>()
const guestIds = new WeakMap<GuestWindowLike, string>()
let runtime: WineRuntime | null = null
let bootPromise: Promise<WineRuntime> | null = null
const runtimeHost = globalThis as typeof globalThis & { __itmWineRuntime?: WineRuntime | null }

function rememberRuntime(next: WineRuntime | null): void {
  runtime = next
  runtimeHost.__itmWineRuntime = next
}

function currentRuntime(): WineRuntime | null {
  if (runtime) return runtime
  if (runtimeHost.__itmWineRuntime) {
    runtime = runtimeHost.__itmWineRuntime
    return runtime
  }
  return null
}
let guestSeq = 0
let lastError = ''
let lastLog = ''
const spawned: { argv: string[]; handle: SpawnHandle }[] = []
const progressListeners = new Set<ProgressFn>()
const popupListeners = new Set<() => void>()

function emit(progress: WineProgress): void {
  for (const listener of progressListeners) listener(progress)
}

function emitPopups(): void {
  for (const listener of popupListeners) listener()
}

export function onWineProgress(listener: ProgressFn): () => void {
  progressListeners.add(listener)
  return () => progressListeners.delete(listener)
}

export function onWinePopups(listener: () => void): () => void {
  popupListeners.add(listener)
  return () => popupListeners.delete(listener)
}

export function wineLastError(): string {
  return lastError
}

export function wineLastLog(): string {
  return lastLog
}

function appendLog(text: string): void {
  lastLog = `${lastLog}${text}`.slice(-8000)
}

export function wineRuntimeReady(): boolean {
  return (runtime ?? runtimeHost.__itmWineRuntime)?.system.state.phase === 'running'
}

export function listWineGuests(): WineGuestHandle[] {
  return [...guests.entries()].map(([id, guest]) => wrapGuest(id, guest))
}

export function getWineGuest(id: string): WineGuestHandle | null {
  const guest = guests.get(id)
  return guest ? wrapGuest(id, guest) : null
}

function wrapGuest(id: string, guest: GuestWindowLike): WineGuestHandle {
  return {
    id,
    title: guest.title || 'Programa Windows',
    width: guest.width,
    height: guest.height,
    canvas: guest.canvas,
    decorations: guest.decorations,
    kind: guest.kind,
    x: guest.x,
    y: guest.y,
    placed: guest.placed,
    parentId: guest.parent ? guestIds.get(guest.parent) ?? null : null,
    close: () => guest.close(),
    focus: () => guest.focus(),
    resize: (width, height) => guest.resize(width, height),
    place: (x, y) => guest.place(x, y),
    setMaximized: (maximized, width, height) => guest.setStates({ maximized }, width, height),
  }
}

function wineUrl(path: string): string {
  return `${WINE_ROOT}/${path.replace(/^\/+/, '')}`
}

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(wineUrl(path))
  if (!response.ok) throw new Error(`${path}: ${response.status} ${response.statusText}`)
  return (await response.json()) as T
}

function hardLinks(tar: Uint8Array): Set<string> {
  const out = new Set<string>()
  const dec = new TextDecoder()
  const field = (at: number, n: number) => dec.decode(tar.subarray(at, at + n)).replace(/\0.*$/s, '')
  let longName: string | null = null
  let paxPath: string | null = null
  for (let at = 0; at + 512 <= tar.length; ) {
    if (tar[at] === 0) break
    const size = parseInt(field(at + 124, 12).trim() || '0', 8)
    const type = String.fromCharCode(tar[at + 156])
    const body = tar.subarray(at + 512, at + 512 + size)
    const prefix = field(at + 345, 155)
    const name = paxPath ?? longName ?? (prefix ? `${prefix}/${field(at, 100)}` : field(at, 100))
    if (type === 'L') longName = dec.decode(body).replace(/\0.*$/s, '')
    else if (type === 'x') {
      const match = /\d+ path=([^\n]*)\n/.exec(dec.decode(body))
      paxPath = match ? match[1] : null
    } else {
      if (type === '1') out.add(`/${name.replace(/^\.?\/+/, '')}`)
      longName = null
      paxPath = null
    }
    at += 512 + Math.ceil(size / 512) * 512
  }
  return out
}

function envObject(list: string[] | undefined): Record<string, string> {
  return Object.fromEntries((list ?? []).map((entry) => [entry.slice(0, entry.indexOf('=')), entry.slice(entry.indexOf('=') + 1)]))
}

async function ensureAudio(system: SystemLike): Promise<WineRuntime['audio']> {
  try {
    const mod = (await import(/* @vite-ignore */ new URL(`${WINE_ROOT}/rt/audio.mjs`, location.origin).href)) as {
      WebAudio: new (sys: SystemLike) => { ready: Promise<unknown> }
    }
    return new mod.WebAudio(system)
  } catch {
    return null
  }
}

function attachGuest(guest: GuestWindowLike): void {
  if (guestIds.has(guest)) return
  const id = `guest_${++guestSeq}`
  guestIds.set(guest, id)
  guests.set(id, guest)
  const syncTitle = () => {
    const win = useWindows.getState().windows.find((item) => item.appId === 'wine' && item.payload.guestId === id)
    if (win && guest.title) useWindows.getState().setTitle(win.id, guest.title)
  }
  guest.addEventListener('title', syncTitle)
  guest.addEventListener('closed', () => {
    guests.delete(id)
    const win = useWindows.getState().windows.find((item) => item.appId === 'wine' && item.payload.guestId === id)
    if (win) useWindows.getState().close(win.id)
    emitPopups()
    void flushWineStore()
  })
  guest.addEventListener('resized', () => {
    const win = useWindows.getState().windows.find((item) => item.appId === 'wine' && item.payload.guestId === id)
    if (!win || win.maximized) return
    useWindows.getState().resize(win.id, {
      x: win.x,
      y: win.y,
      width: Math.max(win.minWidth, guest.width + 8),
      height: Math.max(win.minHeight, guest.height + 28),
    })
  })
  guest.addEventListener('request', (event) => {
    const kind = (event as Event & { kind?: string }).kind
    const win = useWindows.getState().windows.find((item) => item.appId === 'wine' && item.payload.guestId === id)
    if (!win || !kind) return
    if (kind === 'minimize') useWindows.getState().minimize(win.id)
    if (kind === 'maximize') {
      useWindows.getState().toggleMax(win.id, { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight - 30 })
    }
    if (kind === 'unmaximize') useWindows.getState().restore(win.id)
    if (kind === 'close') guest.close()
  })
  if (guest.kind === 'toplevel') {
    const offset = cascadeOffset(useWindows.getState().windows.length)
    launchApp('wine', {
      guestId: id,
      title: guest.title || 'Programa Windows',
    })
    const opened = useWindows.getState().windows.find((item) => item.appId === 'wine' && item.payload.guestId === id)
    if (opened) {
      useWindows.getState().resize(opened.id, {
        x: guest.placed ? Math.max(8, guest.x) : offset.x,
        y: guest.placed ? Math.max(8, guest.y) : offset.y,
        width: Math.max(320, guest.width + 8),
        height: Math.max(200, guest.height + 28),
      })
    }
  } else {
    emitPopups()
  }
}

export async function bootWine(onProgress?: ProgressFn): Promise<WineRuntime> {
  if (runtime) return runtime
  if (runtimeHost.__itmWineRuntime) {
    runtime = runtimeHost.__itmWineRuntime
    return runtime
  }
  if (bootPromise) return bootPromise
  if (onProgress) progressListeners.add(onProgress)
  bootPromise = (async () => {
    if (!globalThis.crossOriginIsolated) {
      throw new Error('O GEX precisa de isolamento de origem cruzada (COOP/COEP). Recarregue a página depois que o servidor enviar esses cabeçalhos.')
    }
    if (!navigator.gpu) {
      throw new Error('Este navegador não tem WebGPU, exigido pelo GEX + Wine Web. Use Chrome ou Edge recentes com aceleração de hardware.')
    }
    const consent = readWineConsent()
    if (!consent?.accepted) throw new Error('A execução de programas Windows precisa da autorização do ambiente isolado.')

    emit({ phase: 'download', message: 'Lendo o motor GEX + Wine Web', done: 0, total: 1 })
    const moduleUrl = (path: string) => new URL(wineUrl(path), location.origin).href
    const [{ System, hostTimeZone }, { OPFSFilesystem }, { HostWindows }, { MesaGl }] = await Promise.all([
      import(/* @vite-ignore */ moduleUrl('rt/index.mjs')) as Promise<{
        System: new (options: { arch: string; xcache: boolean }) => SystemLike
        hostTimeZone: () => Record<string, string>
      }>,
      import(/* @vite-ignore */ moduleUrl('rt/fs.mjs')) as Promise<{
        OPFSFilesystem: (new (sys: SystemLike, options: { name: string; wait?: boolean }) => FsLike) & {
          busy?: (name: string) => Promise<boolean>
        }
      }>,
      import(/* @vite-ignore */ moduleUrl('rt/windows-host.mjs')) as Promise<{
        HostWindows: new (sys: SystemLike, options?: { width?: number; height?: number }) => HostWindowsLike
      }>,
      import(/* @vite-ignore */ moduleUrl('rt/gl.mjs')) as Promise<{ MesaGl: new (sys: SystemLike, options?: { d3d?: boolean }) => unknown }>,
    ])

    const nt = await loadJson<{
      exe: string
      env: string[]
      cwd: string
      d3d?: boolean
      xattrs?: Record<string, unknown>
      params?: { lazy?: string; pieces?: string }
    }>('project/build/web/nt.json')
    const pack = await loadJson<{ build?: string; files?: Record<string, { size: number; zsize: number }> }>('pack.json').catch(
      (): { build?: string; files?: Record<string, { size: number; zsize: number }> } => ({ files: {} }),
    )
    const restIndex = await fetch(wineUrl('project/build/web/rest.bin.json'))
    if (!restIndex.ok) {
      throw new Error('O índice rest.bin.json do Wine Web não está no servidor. Sem ele o motor não lê msiexec, DLLs e o restante do prefixo.')
    }
    const { ZSTDDecoder } = (await import(/* @vite-ignore */ moduleUrl('vendor/zstddec-stream.mjs'))) as {
      ZSTDDecoder: new () => { init: () => Promise<void>; decode: (bytes: Uint8Array, size: number) => Uint8Array }
    }
    const zstd = new ZSTDDecoder()
    await zstd.init()

    let done = 0
    let total = 0
    const packed = (path: string) => pack.files?.[`/${path.replace(/^\/+/, '')}` as string] ?? null
    const bytes = async (path: string) => {
      const entry = packed(path)
      const url = wineUrl(entry ? `${path}.zst` : path) + (entry && pack.build ? `?v=${pack.build}` : '')
      const response = await fetch(url)
      if (!response.ok) throw new Error(`${path}: ${response.status} ${response.statusText}`)
      const raw = new Uint8Array(await response.arrayBuffer())
      done += raw.byteLength
      emit({ phase: 'download', message: `Baixando ${path.split('/').pop()}`, done, total })
      if (!entry) return raw
      const out = zstd.decode(raw, entry.size)
      if (out.length !== entry.size) throw new Error(`${path}: decoded ${out.length} of ${entry.size} bytes`)
      return out
    }

    if (OPFSFilesystem.busy && (await OPFSFilesystem.busy(WINE_STORE))) {
      throw new Error('O disco virtual do Wine já está aberto em outra aba. Feche a outra aba e tente de novo.')
    }

    const sys = new System({ arch: 'x86', xcache: true })
    const fs = new OPFSFilesystem(sys, { name: WINE_STORE, wait: true })
    const params = nt.params ?? {}
    if (params.lazy) {
      fs.setLazySource(new URL(wineUrl('site/lazy-source.mjs'), location.href), {
        data: {
          base: new URL(wineUrl(params.lazy.replace(/[^/]*$/, '')), location.href).href,
          zstd: new URL(wineUrl('vendor/zstddec-stream.mjs'), location.href).href,
          cache: 'itm-wine-rest-v1',
        },
      })
    }

    const tarPath = 'project/build/web/rootfs.tar'
    const pieceList = params.pieces ? await loadJson<{ pieces: [string, number, string][]; files: [string, number, number, number][] }>(params.pieces) : null
    for (const path of [tarPath, ...(pieceList?.pieces ?? []).map(([url]) => url), ...(params.lazy ? [params.lazy] : [])]) {
      total += packed(path.replace(/^\//, ''))?.zsize ?? 0
    }
    emit({ phase: 'download', message: 'Montando o disco do Wine', done, total })
    const lazyList = params.lazy ? bytes(params.lazy.replace(/^\//, '')).then((raw) => JSON.parse(new TextDecoder().decode(raw)) as { files: [string, number, string, number?, number?][] }) : null
    const tar = await bytes(tarPath)
    await fs.addTar(tar)
    if (pieceList) {
      const hard = hardLinks(tar)
      const pieces: Uint8Array[] = new Array(pieceList.pieces.length)
      let next = 0
      const one = async () => {
        while (next < pieces.length) {
          const index = next
          next += 1
          pieces[index] = await bytes(pieceList.pieces[index][0].replace(/^\//, ''))
        }
      }
      await Promise.all([one(), one(), one(), one()])
      const files: Record<string, Uint8Array> = {}
      for (const [path, index, offset, size] of pieceList.files) {
        if (!hard.has(path)) files[path] = pieces[index].subarray(offset, offset + size)
      }
      await fs.addFiles(files)
    }
    const lazy = lazyList ? (await lazyList).files : []
    if (lazy.length) {
      await fs.addTar(null, {
        lazy: lazy.map(([path, size, key, mtime, mode]) => [path, size, key, mode ?? undefined, mtime ?? undefined]),
      })
    }
    if (nt.xattrs && Object.keys(nt.xattrs).length) await fs.addTar(null, { xattrs: nt.xattrs })

    const windows = new HostWindows(sys, { width: Math.max(800, window.innerWidth), height: Math.max(600, window.innerHeight) })
    windows.addEventListener('window', (event) => {
      const guest = (event as Event & { window: GuestWindowLike }).window
      if (guest) attachGuest(guest)
    })
    new MesaGl(sys, { d3d: !!nt.d3d })

    sys.addEventListener('crash', (event) => {
      const crash = event as Event & { name?: string; reason?: string }
      lastError = `${crash.name || 'programa'}: ${crash.reason || 'falha'}`
      appendLog(`${lastError}\n`)
    })
    sys.addEventListener('notice', (event) => {
      const notice = event as Event & { text?: string }
      lastError = String(notice.text || '')
      appendLog(`${lastError}\n`)
    })
    sys.addEventListener('console', (event) => {
      const line = event as Event & { text?: string }
      appendLog(String(line.text || ''))
    })

    emit({ phase: 'boot', message: 'Iniciando o kernel e o Wine', done: total || 1, total: total || 1 })
    await sys.boot()
    if (consent.network) {
      const { Wisp } = (await import(/* @vite-ignore */ moduleUrl('rt/net-wisp.mjs'))) as { Wisp: new (url: string) => unknown }
      sys.network = new Wisp(WINE_WISP)
    }
    fs.lazyPort?.start()
    const restBundles = [...new Set(lazy.map(([, , key]) => String(key)).filter((key) => key.includes('#')).map((key) => key.slice(0, key.lastIndexOf('#'))))]
    if (fs.lazyPort && restBundles.length) fs.lazyPort.postMessage({ ahead: { bundles: restBundles } })

    const env = {
      ...envObject(nt.env),
      ...windows.env,
      ...hostTimeZone(),
      WINEPREFIX: WINE_PREFIX,
      GEX_WINE_PREFIX: '/wine',
      GEX_WIN_STRICT: '1',
      WINEDEBUG: 'err+all',
    }
    rememberRuntime({ system: sys, fs, windows, env, audio: null })
    bindWinePersistence(runtime!)
    try {
      await assertWinePrefix(fs)
    } catch (error) {
      await sys.shutdown().catch(() => undefined)
      rememberRuntime(null)
      throw error
    }
    await flushWineStore()
    emit({ phase: 'ready', message: 'Wine pronto', done: total || 1, total: total || 1 })
    return runtime!
  })().catch((error) => {
    bootPromise = null
    lastError = error instanceof Error ? error.message : String(error)
    emit({ phase: 'failed', message: lastError, done: 0, total: 0 })
    throw error
  })
  return bootPromise
}

export async function enableWineAudio(): Promise<void> {
  const current = await bootWine()
  if (!current.audio) current.audio = await ensureAudio(current.system)
  await current.audio?.ready
}

export async function writeWineFile(guestPath: string, data: Uint8Array): Promise<void> {
  const current = await bootWine()
  const dir = guestPath.slice(0, guestPath.lastIndexOf('/'))
  await current.fs.mkdir(dir, { recursive: true })
  await current.fs.writeFile(guestPath, data)
  await current.system.sync().catch(() => undefined)
}

export async function flushWineStore(): Promise<void> {
  const current = currentRuntime()
  if (!current) return
  if (typeof current.system.signal === 'function') {
    await current.system.signal('wineserver', 'SIGUSR1').catch(() => undefined)
  }
  await current.system.sync().catch(() => undefined)
}

async function assertWinePrefix(fs: FsLike): Promise<void> {
  let lastHead = ''
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const data = await fs.readFile(`${WINE_PREFIX}/system.reg`)
      lastHead = new TextDecoder().decode(data.subarray(0, 32))
      if (lastHead.startsWith('WINE REGISTRY')) return
    } catch {
      lastHead = ''
    }
    await new Promise((resolve) => window.setTimeout(resolve, 250))
  }
  if (lastHead) {
    throw new Error('O registro virtual do Windows está corrompido. Reconstrua o disco virtual e instale os programas de novo.')
  }
  throw new Error('O registro virtual do Windows não pôde ser lido. Reconstrua o disco virtual e instale os programas de novo.')
}

export async function resetWineStore(): Promise<void> {
  if (runtime || runtimeHost.__itmWineRuntime) {
    await (runtime ?? runtimeHost.__itmWineRuntime)?.system.shutdown().catch(() => undefined)
    rememberRuntime(null)
    bootPromise = null
  }
  const root = await navigator.storage.getDirectory()
  await root.removeEntry(`gex-fs-${WINE_STORE}`, { recursive: true }).catch(() => undefined)
  const { useWineCatalog, removeWineShortcuts } = await import('./catalog')
  const catalog = useWineCatalog.getState()
  if (!catalog.loaded) await catalog.load()
  for (const program of catalog.programs) {
    removeWineShortcuts(program.id)
    await catalog.remove(program.id)
  }
  await catalog.setBaseline([])
  const { persistApp } = await import('../data/persist')
  await persistApp()
}

function bindWinePersistence(current: WineRuntime): void {
  const flush = () => {
    void flushWineStore()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
  window.addEventListener('pagehide', flush)
  window.addEventListener('freeze', flush)
  window.addEventListener('beforeunload', flush)
  window.setInterval(flush, 5000)
  void navigator.storage?.persist?.().catch(() => undefined)
  void current
}

export async function runWineProgram(dosOrGuestPath: string, args: string[] = []): Promise<{ code: number; signal: string | null }> {
  const current = await bootWine()
  await enableWineAudio()
  lastError = ''
  const dos = dosOrGuestPath.includes(':') ? dosOrGuestPath : wineDosPath(dosOrGuestPath)
  const argv = wineSpawnArgv(dos, args)
  if (!(await wineFileExists(guestPathFromDos(dos))) && !dos.toLowerCase().includes('msiexec.exe')) {
    throw new Error(`O arquivo ${dos} não está no disco virtual do Wine.`)
  }
  appendLog(`[wine] ${argv.join(' ')}\n`)
  const proc = current.system.spawn(argv, { env: current.env, cwd: `${WINE_DRIVE_C}/users/gex` })
  spawned.push({ argv, handle: proc })
  appendLog(`[wine] stdout=${proc.stdout ? 'sim' : 'não'} stderr=${proc.stderr ? 'sim' : 'não'}\n`)
  const pump = (stream: ReadableStream<Uint8Array> | null) => {
    if (!stream) return
    void stream.pipeTo(new WritableStream({ write: (chunk) => appendLog(new TextDecoder().decode(chunk)) })).catch(() => undefined)
  }
  pump(proc.stdout)
  pump(proc.stderr)
  try {
    const result = await proc.exited
    const running = current.system.describe().processes.map((item) => `${item.pid ?? '?'}:${item.argv.join(' ')}`).join(' | ')
    appendLog(`\n[wine] saída ${result.code}${result.signal ? ` sinal ${result.signal}` : ''}\n`)
    if (running) appendLog(`[wine] ainda ativos: ${running}\n`)
    if (result.code !== 0) lastError = lastError || `O Wine encerrou com código ${result.code}.`
    await flushWineStore()
    return result
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error)
    appendLog(`${lastError}\n`)
    throw error
  }
}

export async function listWineDir(path: string): Promise<{ name: string; type: string }[]> {
  const current = await bootWine()
  try {
    return await current.fs.readdir(path)
  } catch {
    return []
  }
}

export async function wineFileExists(path: string): Promise<boolean> {
  const current = await bootWine()
  try {
    await current.fs.stat(path)
    return true
  } catch {
    return false
  }
}

export async function readWineFile(path: string): Promise<Uint8Array | null> {
  const current = await bootWine()
  try {
    return await current.fs.readFile(path)
  } catch {
    return null
  }
}

export async function removeWinePath(path: string): Promise<void> {
  const current = await bootWine()
  await current.fs.rm(path, { recursive: true, force: true })
  await current.system.sync().catch(() => undefined)
}

export function wineProcesses(): { pid: number | null; name: string; argv: string[] }[] {
  const current = currentRuntime()
  if (!current) return []
  return current.system.describe().processes.map((proc) => ({
    pid: proc.pid,
    name: proc.argv[proc.argv.length - 1] || proc.argv[0] || 'wine',
    argv: proc.argv,
  }))
}

export async function killWinePid(pid: number): Promise<void> {
  const runtime = currentRuntime()
  if (!runtime) return
  const proc = runtime.system.describe().processes.find((item) => item.pid === pid)
  if (!proc) return
  const match = spawned.find((item) => item.argv.join(' ') === proc.argv.join(' ') || item.argv.some((part) => proc.argv.includes(part)))
  match?.handle.kill('SIGTERM')
  const guest = [...guests.values()].find((item) => item.kind === 'toplevel')
  guest?.close()
  await flushWineStore()
}

export function wineGuestPathForDownload(name: string): string {
  return `${WINE_DOWNLOADS}/${name}`
}

export function wineDosDownloads(name: string): string {
  return `C:\\users\\gex\\Downloads\\${name}`
}

export { guestPathFromDos }
