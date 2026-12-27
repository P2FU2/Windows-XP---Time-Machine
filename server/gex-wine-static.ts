import { createReadStream, existsSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, normalize, resolve, sep } from 'node:path'
import type { Plugin } from 'vite'

const PREFIX = '/gex-wine/'
const ROOT = resolve(process.cwd(), 'public', 'gex-wine')

const TYPES: Record<string, string> = {
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

function isolate(res: ServerResponse): void {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
}

function filePath(urlPath: string): string | null {
  const decoded = decodeURIComponent(urlPath.slice(PREFIX.length).split('?')[0] || '')
  const cleaned = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '')
  const full = resolve(ROOT, cleaned)
  if (full !== ROOT && !full.startsWith(ROOT + sep)) return null
  return full
}

function parseRange(header: string | undefined, size: number): { start: number; end: number } | null {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return null
  const start = match[1] ? Number(match[1]) : 0
  const end = match[2] ? Number(match[2]) : size - 1
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || start >= size) return null
  return { start, end: Math.min(end, size - 1) }
}

function sendFile(req: IncomingMessage, res: ServerResponse, full: string): void {
  const stat = statSync(full)
  if (!stat.isFile()) {
    res.statusCode = 404
    res.end('Not found')
    return
  }
  isolate(res)
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Content-Type', TYPES[extname(full).toLowerCase()] || 'application/octet-stream')
  const range = parseRange(typeof req.headers.range === 'string' ? req.headers.range : undefined, stat.size)
  if (range) {
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${stat.size}`)
    res.setHeader('Content-Length', String(range.end - range.start + 1))
    if ((req.method || 'GET').toUpperCase() === 'HEAD') {
      res.end()
      return
    }
    createReadStream(full, { start: range.start, end: range.end }).pipe(res)
    return
  }
  res.statusCode = 200
  res.setHeader('Content-Length', String(stat.size))
  if ((req.method || 'GET').toUpperCase() === 'HEAD') {
    res.end()
    return
  }
  createReadStream(full).pipe(res)
}

function handle(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const url = req.url || ''
  if (!url.startsWith(PREFIX)) {
    next()
    return
  }
  const method = (req.method || 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    next()
    return
  }
  const full = filePath(url)
  if (!full || !existsSync(full)) {
    isolate(res)
    res.statusCode = 404
    res.end('Not found')
    return
  }
  try {
    sendFile(req, res, full)
  } catch {
    isolate(res)
    res.statusCode = 500
    res.end('Falha ao ler o motor GEX + Wine Web.')
  }
}

export function gexWineStaticPlugin(): Plugin {
  return {
    name: 'itm-gex-wine-static',
    configureServer(server) {
      server.middlewares.use(handle)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle)
    },
  }
}
