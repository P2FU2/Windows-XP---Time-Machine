import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { assertPublicHttpUrl } from './browse-proxy.ts'

const PREFIX = '/itm-audio'
const MAX_BYTES = 12 * 1024 * 1024
const FETCH_MS = 20000

function send(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8'): void {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

export function isAudioDownload(url: URL, contentType: string): boolean {
  const path = url.pathname.toLowerCase()
  const type = contentType.toLowerCase()
  if (path.endsWith('.mp3') || path.endsWith('.wav') || path.endsWith('.ogg')) return true
  return (
    type.includes('audio/mpeg') ||
    type.includes('audio/mp3') ||
    type.includes('audio/wav') ||
    type.includes('audio/x-wav') ||
    type.includes('audio/wave') ||
    type.includes('audio/ogg')
  )
}

function fileNameFrom(url: URL, contentType: string): string {
  const last = decodeURIComponent(url.pathname.split('/').pop() || '')
  const lower = last.toLowerCase()
  if (lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.ogg')) return last
  if (contentType.includes('wav')) return 'download.wav'
  if (contentType.includes('ogg')) return 'download.ogg'
  return 'download.mp3'
}

async function handleAudio(reqUrl: URL, res: ServerResponse): Promise<void> {
  const target = reqUrl.searchParams.get('url') || ''
  try {
    const url = await assertPublicHttpUrl(target)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_MS)
    const response = await fetch(url.toString(), {
      headers: { accept: 'audio/mpeg,audio/wav,audio/*;q=0.8,*/*;q=0.1' },
      redirect: 'follow',
      signal: controller.signal,
    })
    clearTimeout(timer)
    const finalUrl = new URL(response.url || url.toString())
    await assertPublicHttpUrl(finalUrl.toString())
    const type = response.headers.get('content-type') || ''
    if (!response.ok || !isAudioDownload(finalUrl, type)) {
      send(res, 415, 'O endereço precisa apontar para um arquivo MP3, WAV ou OGG.')
      return
    }
    const length = Number(response.headers.get('content-length') || '0')
    if (length > MAX_BYTES) {
      send(res, 413, 'O arquivo passa do limite de 12 MB.')
      return
    }
    const body = Buffer.from(await response.arrayBuffer())
    if (body.byteLength > MAX_BYTES) {
      send(res, 413, 'O arquivo passa do limite de 12 MB.')
      return
    }
    res.statusCode = 200
    const path = finalUrl.pathname.toLowerCase()
    res.setHeader('Content-Type', type || (path.endsWith('.wav') ? 'audio/wav' : path.endsWith('.ogg') ? 'audio/ogg' : 'audio/mpeg'))
    res.setHeader('X-ITM-Filename', fileNameFrom(finalUrl, type))
    res.setHeader('Cache-Control', 'no-store')
    res.end(body)
  } catch {
    send(res, 400, 'Não foi possível baixar este endereço.')
  }
}

async function onRequest(req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> {
  if (!req.url?.startsWith(PREFIX)) {
    next()
    return
  }
  await handleAudio(new URL(req.url, 'http://localhost'), res)
}

export function audioProxyPlugin(): Plugin {
  return {
    name: 'itm-audio-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void onRequest(req, res, next)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void onRequest(req, res, next)
      })
    },
  }
}
