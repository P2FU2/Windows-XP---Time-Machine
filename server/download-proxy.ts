import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { assertPublicHttpUrl } from './browse-proxy.ts'

const PREFIX = '/itm-download'
const MAX_BYTES = 512 * 1024 * 1024
const FETCH_MS = 120000

function send(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8'): void {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

export function fileNameFromDownload(url: URL, disposition: string, contentType: string): string {
  const starred = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (starred?.[1]) {
    try {
      return decodeURIComponent(starred[1].trim().replace(/^"|"$/g, ''))
    } catch {
      /* keep looking */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition)
  if (plain?.[1]) return plain[1].trim()
  const last = decodeURIComponent(url.pathname.split('/').pop() || '')
  if (last && last !== '/') return last
  if (contentType.includes('pdf')) return 'documento.pdf'
  if (contentType.includes('zip')) return 'arquivo.zip'
  if (contentType.startsWith('video/')) return 'video.mp4'
  if (contentType.startsWith('audio/')) return 'musica.mp3'
  if (contentType.startsWith('image/')) return 'imagem.jpg'
  return 'download.bin'
}

export function isBlockedDownloadType(contentType: string): boolean {
  const type = contentType.toLowerCase()
  return type.includes('text/html') || type.includes('application/xhtml')
}

async function handleDownload(req: IncomingMessage, reqUrl: URL, res: ServerResponse): Promise<void> {
  const target = reqUrl.searchParams.get('url') || ''
  try {
    const url = await assertPublicHttpUrl(target)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_MS)
    const headers: Record<string, string> = { accept: '*/*' }
    if (typeof req.headers.range === 'string') headers.range = req.headers.range
    const response = await fetch(url.toString(), {
      headers,
      redirect: 'follow',
      signal: controller.signal,
    })
    clearTimeout(timer)
    const finalUrl = new URL(response.url || url.toString())
    await assertPublicHttpUrl(finalUrl.toString())
    const type = response.headers.get('content-type') || 'application/octet-stream'
    if (!response.ok && response.status !== 206) {
      send(res, response.status || 502, 'Não foi possível baixar este endereço.')
      return
    }
    const length = Number(response.headers.get('content-length') || '0')
    if (length > MAX_BYTES) {
      send(res, 413, 'O arquivo passa do limite de 512 MB.')
      return
    }
    const name = fileNameFromDownload(finalUrl, response.headers.get('content-disposition') || '', type)
    res.statusCode = response.status
    res.setHeader('Content-Type', type.split(';')[0] || 'application/octet-stream')
    res.setHeader('X-ITM-Filename', name)
    res.setHeader('X-ITM-Type', type)
    res.setHeader('Cache-Control', 'no-store')
    const ranges = response.headers.get('accept-ranges')
    const contentRange = response.headers.get('content-range')
    if (ranges) res.setHeader('Accept-Ranges', ranges)
    if (contentRange) res.setHeader('Content-Range', contentRange)
    if (length) res.setHeader('Content-Length', String(length))
    if (!response.body) {
      res.end()
      return
    }
    const reader = response.body.getReader()
    let received = 0
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      received += chunk.value.byteLength
      if (received > MAX_BYTES) {
        controller.abort()
        if (!res.headersSent) send(res, 413, 'O arquivo passa do limite de 512 MB.')
        else res.destroy()
        return
      }
      res.write(Buffer.from(chunk.value))
    }
    res.end()
  } catch {
    if (!res.headersSent) send(res, 400, 'Não foi possível baixar este endereço.')
    else res.destroy()
  }
}

async function onRequest(req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> {
  if (!req.url?.startsWith(PREFIX)) {
    next()
    return
  }
  await handleDownload(req, new URL(req.url, 'http://localhost'), res)
}

export function downloadProxyPlugin(): Plugin {
  return {
    name: 'itm-download-proxy',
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

export { MAX_BYTES as MAX_DOWNLOAD_BYTES }
