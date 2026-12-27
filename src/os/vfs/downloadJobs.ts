import { create } from 'zustand'
import { getDb } from '../../data/db'
import { persistApp } from '../../data/persist'
import { isAudioMime, mimeFromName } from '../../shared/format'
import { ROOT_IDS } from '../../shared/ids'
import { MAX_DOWNLOAD_BYTES, sanitizeFileName } from '../../shared/sanitize'
import { registerExistingAudio } from '../../apps/music/audioFiles'
import { useNotify } from '../notifications/store'
import { useSession } from '../session/store'
import { ensureDownloadsFolder } from './downloads'
import { useVfs } from './store'
import type { VfsNode } from '../../shared/types'

export type DownloadStatus = 'queued' | 'running' | 'paused' | 'done' | 'error' | 'cancelled'

export interface DownloadJob {
  id: string
  url: string
  name: string
  folderId: string
  status: DownloadStatus
  received: number
  total: number
  speed: number
  error: string
  fileId: string | null
  startedAt: number
  updatedAt: number
}

interface DownloadState {
  jobs: DownloadJob[]
  history: DownloadJob[]
  load: () => Promise<void>
  start: (url: string, historicalDate: string, folderId?: string) => Promise<DownloadJob>
  begin: (url: string, historicalDate: string, folderId?: string) => DownloadJob
  pause: (id: string) => void
  resume: (id: string, historicalDate: string) => Promise<void>
  cancel: (id: string) => void
  clearHistory: () => Promise<void>
}

const HISTORY_KEY = 'download-history'
const controllers = new Map<string, AbortController>()
const buffers = new Map<string, Uint8Array[]>()

function jobId(): string {
  return `dl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

async function saveHistory(history: DownloadJob[]): Promise<void> {
  await (await getDb()).put('kv', history.slice(0, 80), HISTORY_KEY)
}

function patchJob(id: string, patch: Partial<DownloadJob>): void {
  useDownloads.setState((state) => ({
    jobs: state.jobs.map((job) => (job.id === id ? { ...job, ...patch, updatedAt: Date.now() } : job)),
  }))
}

async function finishJob(job: DownloadJob, blob: Blob, historicalDate: string): Promise<VfsNode> {
  const folderId = job.folderId || ensureDownloadsFolder(historicalDate)
  const name = sanitizeFileName(job.name) || 'download'
  const created = await useVfs.getState().importBlob(folderId, name, blob, historicalDate, blob.type || mimeFromName(name))
  if (!created) throw new Error('O arquivo baixado não pôde ser salvo.')
  const node = useVfs.getState().nodes[created.id] ?? created
  if (isAudioMime(node.mime, node.name)) registerExistingAudio(node, historicalDate)
  await persistApp()
  const done: DownloadJob = { ...job, status: 'done', fileId: node.id, received: blob.size, total: blob.size, speed: 0, updatedAt: Date.now() }
  useDownloads.setState((state) => ({
    jobs: state.jobs.map((item) => (item.id === job.id ? done : item)),
    history: [done, ...state.history.filter((item) => item.id !== job.id)].slice(0, 80),
  }))
  await saveHistory(useDownloads.getState().history)
  const folder = useVfs.getState().nodes[folderId]
  useNotify.getState().push('Download concluído', `${node.name} foi salvo em ${folder?.name || 'Downloads'}.`)
  return node
}

function downloadLimit(): number {
  switch (useSession.getState().experience.internetSpeed) {
    case 'dialup':
      return 6 * 1024
    case '256':
      return 32 * 1024
    case '512':
      return 64 * 1024
    case '1m':
      return 128 * 1024
    case '5m':
      return 640 * 1024
    case '10m':
      return 1280 * 1024
    default:
      return 0
  }
}

function isSameOriginDownload(raw: string): boolean {
  try {
    const parsed = new URL(raw, typeof window === 'undefined' ? 'http://localhost' : window.location.origin)
    return typeof window !== 'undefined' && parsed.origin === window.location.origin
  } catch {
    return false
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}

function createJob(raw: string, historicalDate: string, folderId?: string): DownloadJob {
  const url = raw.trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('Informe um endereço http ou https.')
  const folder = folderId || ensureDownloadsFolder(historicalDate)
  const fromUrl = decodeURIComponent(url.split('?')[0]?.split('/').pop() || '')
  return {
    id: jobId(),
    url,
    name: sanitizeFileName(fromUrl) || 'download',
    folderId: folder,
    status: 'queued',
    received: 0,
    total: 0,
    speed: 0,
    error: '',
    fileId: null,
    startedAt: Date.now(),
    updatedAt: Date.now(),
  }
}

async function runJob(job: DownloadJob, historicalDate: string, resumeFrom = 0): Promise<void> {
  const controller = new AbortController()
  controllers.set(job.id, controller)
  patchJob(job.id, { status: 'running', error: '' })
  const headers: Record<string, string> = {}
  if (resumeFrom > 0) headers.Range = `bytes=${resumeFrom}-`
  const started = Date.now()
  let received = resumeFrom
  const chunks = buffers.get(job.id) ?? []
  try {
    const source = isSameOriginDownload(job.url) ? job.url : `/itm-download?url=${encodeURIComponent(job.url)}`
    const response = await fetch(source, { headers, signal: controller.signal })
    if (!response.ok && response.status !== 206) {
      throw new Error((await response.text()).trim() || 'Não foi possível baixar esse arquivo.')
    }
    const headerName = response.headers.get('x-itm-filename') || job.name
    const totalHeader = Number(response.headers.get('content-length') || '0')
    const total = response.status === 206 ? resumeFrom + totalHeader : totalHeader
    if (total > MAX_DOWNLOAD_BYTES) throw new Error('O arquivo passa do limite de 512 MB.')
    patchJob(job.id, { name: sanitizeFileName(headerName) || job.name, total })
    if (!response.body) throw new Error('O servidor não enviou o arquivo.')
    if (resumeFrom > 0 && response.status === 200) {
      chunks.length = 0
      received = 0
    }
    const reader = response.body.getReader()
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      if (received + chunk.value.byteLength > MAX_DOWNLOAD_BYTES) throw new Error('O arquivo passa do limite de 512 MB.')
      const limit = downloadLimit()
      let offset = 0
      while (offset < chunk.value.byteLength) {
        const pending = chunk.value.byteLength - offset
        const step = limit > 0 ? Math.min(pending, Math.max(2048, Math.floor(limit / 8))) : pending
        const slice = chunk.value.subarray(offset, offset + step)
        chunks.push(slice)
        offset += step
        received += step
        const elapsed = Math.max(0.2, (Date.now() - started) / 1000)
        patchJob(job.id, { received, total: total || received, speed: Math.round((received - resumeFrom) / elapsed) })
        if (limit > 0) {
          const expected = (received - resumeFrom) / limit
          if (expected > elapsed) await wait((expected - elapsed) * 1000, controller.signal)
        }
      }
    }
    buffers.delete(job.id)
    controllers.delete(job.id)
    const headerType = (response.headers.get('content-type') || '').split(';')[0] || ''
    const mime = !headerType || headerType === 'application/octet-stream' ? mimeFromName(headerName) : headerType
    const parts: BlobPart[] = chunks.map((chunk) => {
      const copy = new Uint8Array(chunk.byteLength)
      copy.set(chunk)
      return copy
    })
    const blob = new Blob(parts, { type: mime })
    await finishJob({ ...job, name: sanitizeFileName(headerName) || job.name }, blob, historicalDate)
  } catch (error) {
    controllers.delete(job.id)
    if (controller.signal.aborted) {
      const current = useDownloads.getState().jobs.find((item) => item.id === job.id)
      if (current?.status === 'cancelled') {
        buffers.delete(job.id)
        return
      }
      buffers.set(job.id, chunks)
      patchJob(job.id, { status: 'paused', received, speed: 0 })
      return
    }
    buffers.delete(job.id)
    const message = error instanceof Error ? error.message : 'Não foi possível baixar esse arquivo.'
    patchJob(job.id, { status: 'error', error: message, speed: 0 })
    throw error
  }
}

export const useDownloads = create<DownloadState>((set, get) => ({
  jobs: [],
  history: [],
  load: async () => {
    const stored = await (await getDb()).get('kv', HISTORY_KEY)
    set({ history: Array.isArray(stored) ? (stored as DownloadJob[]) : [] })
  },
  begin: (raw, historicalDate, folderId) => {
    const job = createJob(raw, historicalDate, folderId)
    set({ jobs: [job, ...get().jobs] })
    void runJob(job, historicalDate).catch(() => undefined)
    return job
  },
  start: async (raw, historicalDate, folderId) => {
    const job = get().begin(raw, historicalDate, folderId)
    const settled = (status?: DownloadStatus) => !status || status === 'done' || status === 'error' || status === 'cancelled'
    if (!settled(get().jobs.find((item) => item.id === job.id)?.status)) {
      await new Promise<void>((resolve) => {
        const stop = useDownloads.subscribe((state) => {
          if (settled(state.jobs.find((item) => item.id === job.id)?.status)) {
            stop()
            resolve()
          }
        })
      })
    }
    const current = get().jobs.find((item) => item.id === job.id) ?? job
    if (current.status === 'error') throw new Error(current.error || 'Não foi possível baixar esse arquivo.')
    return current
  },
  pause: (id) => {
    const job = get().jobs.find((item) => item.id === id)
    if (!job || job.status !== 'running') return
    controllers.get(id)?.abort()
  },
  resume: async (id, historicalDate) => {
    const job = get().jobs.find((item) => item.id === id)
    if (!job || (job.status !== 'paused' && job.status !== 'error')) return
    const buffered = (buffers.get(id) ?? []).reduce((sum, chunk) => sum + chunk.byteLength, 0)
    await runJob(job, historicalDate, buffered || job.received)
  },
  cancel: (id) => {
    patchJob(id, { status: 'cancelled', speed: 0 })
    controllers.get(id)?.abort()
    buffers.delete(id)
  },
  clearHistory: async () => {
    set({ history: [] })
    await saveHistory([])
  },
}))

export function looksLikeDownloadableFile(raw: string): boolean {
  try {
    const url = new URL(raw.includes('://') ? raw : `http://${raw}`)
    return /\.(mp3|wav|ogg|png|jpe?g|gif|webp|pdf|zip|7z|rar|iso|mdx|nes|sfc|smc|gba|gb|gbc|jsdos|exe|msi|com|swf|mp4|webm|wasm|docx|doc|odt|rtf|xlsx|xls|ods|csv|pptx|ppt|odp)$/i.test(url.pathname)
  } catch {
    return false
  }
}

export async function downloadInternetFile(raw: string, historicalDate: string, folderId: string = ROOT_IDS.downloads): Promise<VfsNode> {
  const job = await useDownloads.getState().start(raw, historicalDate, folderId)
  if (job.status !== 'done' || !job.fileId) throw new Error(job.error || 'O download não foi concluído.')
  const node = useVfs.getState().nodes[job.fileId]
  if (!node) throw new Error('O arquivo baixado não aparece no computador.')
  return node
}
