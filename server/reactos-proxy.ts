import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

const PREFIX = '/emulation/os'
const IMAGE_HOST = 'https://i.copy.sh/reactos-v3/'
const STATE_URL = 'https://i.copy.sh/reactos_state-v3.bin.zst'
const CHUNK = /^\/emulation\/os\/reactos\/(\d+-\d+\.img)$/

export function reactOsUpstream(pathname: string): string | null {
  if (pathname === `${PREFIX}/reactos-state.bin.zst`) return STATE_URL
  const chunk = CHUNK.exec(pathname)
  if (!chunk) return null
  return IMAGE_HOST + chunk[1]
}

function send(res: ServerResponse, status: number, body: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = req.method || 'GET'
  if (method !== 'GET' && method !== 'HEAD') {
    send(res, 405, 'Método não permitido')
    return
  }
  const url = new URL(req.url || '/', 'http://localhost')
  const upstream = reactOsUpstream(url.pathname)
  if (!upstream) {
    send(res, 404, 'Imagem de sistema não encontrada')
    return
  }
  const response = await fetch(upstream, { method, redirect: 'follow' })
  res.statusCode = response.status
  res.setHeader('Content-Type', response.headers.get('content-type') || 'application/octet-stream')
  res.setHeader('Cache-Control', 'public, max-age=86400')
  const length = response.headers.get('content-length')
  if (length) res.setHeader('Content-Length', length)
  if (method === 'HEAD' || !response.body) {
    res.end()
    return
  }
  res.end(Buffer.from(await response.arrayBuffer()))
}

async function onRequest(req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> {
  if (!req.url?.startsWith(PREFIX + '/')) {
    next()
    return
  }
  try {
    await handle(req, res)
  } catch {
    if (!res.headersSent) send(res, 502, 'Não foi possível carregar o ReactOS')
  }
}

export function reactOsProxyPlugin(): Plugin {
  return {
    name: 'itm-reactos-proxy',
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
