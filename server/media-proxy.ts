import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { assertPublicHttpUrl } from './browse-proxy.ts'

const PREFIX = '/itm-media'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_AUDIO_BYTES = 12 * 1024 * 1024
const FETCH_MS = 20000

function send(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8'): void {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

export function mediaKind(url: URL, contentType: string): 'image' | 'audio' | null {
  const path = url.pathname.toLowerCase()
  const type = contentType.toLowerCase()
  if (/\.(png|jpe?g|gif|webp)$/.test(path)) return 'image'
  if (/\.(mp3|wav|ogg)$/.test(path)) return 'audio'
  if (type.startsWith('image/') && !type.includes('svg')) return 'image'
  if (
    type.includes('audio/mpeg') ||
    type.includes('audio/mp3') ||
    type.includes('audio/wav') ||
    type.includes('audio/x-wav') ||
    type.includes('audio/wave') ||
    type.includes('audio/ogg')
  ) {
    return 'audio'
  }
  return null
}

function fileNameFrom(url: URL, contentType: string, kind: 'image' | 'audio'): string {
  const last = decodeURIComponent(url.pathname.split('/').pop() || '')
  const lower = last.toLowerCase()
  if (kind === 'image' && /\.(png|jpe?g|gif|webp)$/.test(lower)) return last
  if (kind === 'audio' && /\.(mp3|wav|ogg)$/.test(lower)) return last
  if (kind === 'image') {
    if (contentType.includes('png')) return 'foto.png'
    if (contentType.includes('gif')) return 'foto.gif'
    if (contentType.includes('webp')) return 'foto.webp'
    return 'foto.jpg'
  }
  if (contentType.includes('wav')) return 'musica.wav'
  if (contentType.includes('ogg')) return 'musica.ogg'
  return 'musica.mp3'
}

function contentTypeFor(kind: 'image' | 'audio', type: string, name: string): string {
  if (type && type !== 'application/octet-stream') return type.split(';')[0] || type
  const lower = name.toLowerCase()
  if (kind === 'image') {
    if (lower.endsWith('.png')) return 'image/png'
    if (lower.endsWith('.gif')) return 'image/gif'
    if (lower.endsWith('.webp')) return 'image/webp'
    return 'image/jpeg'
  }
  if (lower.endsWith('.wav')) return 'audio/wav'
  if (lower.endsWith('.ogg')) return 'audio/ogg'
  return 'audio/mpeg'
}

async function handleMedia(reqUrl: URL, res: ServerResponse): Promise<void> {
  const target = reqUrl.searchParams.get('url') || ''
  try {
    const url = await assertPublicHttpUrl(target)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_MS)
    const response = await fetch(url.toString(), {
      headers: { accept: 'image/*,audio/mpeg,audio/wav,audio/ogg,audio/*;q=0.8,*/*;q=0.1' },
      redirect: 'follow',
      signal: controller.signal,
    })
    clearTimeout(timer)
    const finalUrl = new URL(response.url || url.toString())
    await assertPublicHttpUrl(finalUrl.toString())
    const type = response.headers.get('content-type') || ''
    const kind = mediaKind(finalUrl, type)
    if (!response.ok || !kind) {
      send(res, 415, 'O endereço precisa apontar para uma foto PNG, JPG, GIF ou WEBP, ou para um áudio MP3, WAV ou OGG.')
      return
    }
    const maxBytes = kind === 'audio' ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES
    const length = Number(response.headers.get('content-length') || '0')
    if (length > maxBytes) {
      send(res, 413, kind === 'audio' ? 'O arquivo passa do limite de 12 MB.' : 'A foto passa do limite de 5 MB.')
      return
    }
    const body = Buffer.from(await response.arrayBuffer())
    if (body.byteLength > maxBytes) {
      send(res, 413, kind === 'audio' ? 'O arquivo passa do limite de 12 MB.' : 'A foto passa do limite de 5 MB.')
      return
    }
    const name = fileNameFrom(finalUrl, type, kind)
    res.statusCode = 200
    res.setHeader('Content-Type', contentTypeFor(kind, type, name))
    res.setHeader('X-ITM-Filename', name)
    res.setHeader('X-ITM-Kind', kind)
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
  await handleMedia(new URL(req.url, 'http://localhost'), res)
}

export function mediaProxyPlugin(): Plugin {
  return {
    name: 'itm-media-proxy',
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
