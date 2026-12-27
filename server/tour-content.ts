import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

const PREFIX = '/tour-content/'
const ALLOWED = /\.(swf|txt)$/i
const HOST_SWF = 'tour.swf'
const PLAYER_HTML = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <base href="/tour-content/">
  <style>
    html, body, #stage { margin: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
    ruffle-player { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="stage"></div>
  <script>
    window.RufflePlayer = window.RufflePlayer || {};
    window.RufflePlayer.config = {
      publicPath: "/emulation/engines/ruffle/",
      autoplay: "on",
      unmuteOverlay: "hidden",
      letterbox: "on",
      allowFullscreen: false,
    };
  </script>
  <script src="/emulation/engines/ruffle/ruffle.js"></script>
  <script>
    window.addEventListener("load", async () => {
      const ruffle = window.RufflePlayer.newest();
      const player = ruffle.createPlayer();
      player.style.width = "100%";
      player.style.height = "100%";
      player.onFSCommand = (command) => {
        if (String(command).toLowerCase() === "quit") {
          parent.postMessage("itm-tour-quit", window.location.origin);
        }
      };
      document.getElementById("stage").appendChild(player);
      await player.load("tour.swf");
    });
  </script>
</body>
</html>`

let cachedHost: Buffer | null | undefined

export function tourSearchRoots(cwd = process.cwd()): string[] {
  return [
    resolve(cwd, 'local', 'mmTour'),
    resolve(homedir(), 'Downloads', 'mmTour'),
    resolve(homedir(), 'Downloads', 'mmTour', 'mmTour'),
  ]
}

export function safeTourFileName(raw: string): string | null {
  const name = decodeURIComponent(raw).replace(/\\/g, '/').split('/').pop() ?? ''
  if (!name || name === '.' || name === '..') return null
  if (!ALLOWED.test(name)) return null
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return null
  return name
}

export function findTourFile(fileName: string, roots = tourSearchRoots()): string | null {
  const wanted = fileName.toLowerCase()
  for (const root of roots) {
    if (!existsSync(root) || !statSync(root).isDirectory()) continue
    const match = readdirSync(root).find((entry) => entry.toLowerCase() === wanted)
    if (!match) continue
    const full = join(root, match)
    if (statSync(full).isFile()) return full
  }
  return null
}

function findTourExe(roots = tourSearchRoots()): string | null {
  for (const root of roots) {
    if (!existsSync(root) || !statSync(root).isDirectory()) continue
    const match = readdirSync(root).find((entry) => entry.toLowerCase() === 'tour.exe')
    if (!match) continue
    const full = join(root, match)
    if (statSync(full).isFile()) return full
  }
  return null
}

export function extractProjectorSwf(exe: Buffer): Buffer | null {
  for (let offset = 0; offset <= exe.length - 8; offset += 1) {
    const signature = exe.toString('ascii', offset, offset + 3)
    if (signature !== 'FWS' && signature !== 'CWS' && signature !== 'ZWS') continue
    const version = exe[offset + 3]
    if (version < 1 || version > 20) continue
    const declared = exe.readUInt32LE(offset + 4)
    if (declared < 64 || declared > 20_000_000) continue
    if (offset + declared > exe.length) continue
    const swf = exe.subarray(offset, offset + declared)
    if (signature === 'FWS') {
      const text = swf.toString('latin1')
      if (text.includes('LoadIntroNav') && text.includes('intro.swf')) return Buffer.from(swf)
      continue
    }
    if (offset > 0x1000 && declared > 100_000) return Buffer.from(swf)
  }
  return null
}

export function loadTourHost(roots = tourSearchRoots()): Buffer | null {
  if (cachedHost !== undefined) return cachedHost
  const extractedFile = findTourFile(HOST_SWF, roots)
  if (extractedFile) {
    cachedHost = readFileSync(extractedFile)
    return cachedHost
  }
  const exePath = findTourExe(roots)
  if (!exePath) {
    cachedHost = null
    return null
  }
  cachedHost = extractProjectorSwf(readFileSync(exePath))
  return cachedHost
}

function emptySwf(): Buffer {
  const body = Buffer.from([
    0x46, 0x57, 0x53, 0x06, 0x00, 0x00, 0x00, 0x00, 0x78, 0x00, 0x05, 0x5f, 0x00, 0x00, 0x0f, 0xa0, 0x00, 0x00, 0x0c, 0x01,
    0x00, 0x43, 0x02, 0xff, 0xff, 0xff, 0x40, 0x00, 0x00, 0x00,
  ])
  body.writeUInt32LE(body.length, 4)
  return body
}

function send(res: ServerResponse, status: number, body: string | Buffer, type: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

function sendSwf(res: ServerResponse, method: string, data: Buffer): void {
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/x-shockwave-flash')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Length', String(data.length))
  res.end(method === 'HEAD' ? undefined : data)
}

function handle(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const url = req.url || ''
  const path = url.split('?')[0] || ''
  if (path === '/tour-content' || path === '/tour-content/' || path === '/tour-content/run') {
    const method = (req.method || 'GET').toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') {
      send(res, 405, 'Método não permitido', 'text/plain; charset=utf-8')
      return
    }
    send(res, 200, method === 'HEAD' ? '' : PLAYER_HTML, 'text/html; charset=utf-8')
    return
  }
  if (!url.startsWith(PREFIX)) {
    next()
    return
  }
  const method = (req.method || 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    send(res, 405, 'Método não permitido', 'text/plain; charset=utf-8')
    return
  }
  const fileName = safeTourFileName(url.slice(PREFIX.length).split('?')[0] || '')
  if (!fileName) {
    send(res, 404, 'Arquivo do tour não encontrado', 'text/plain; charset=utf-8')
    return
  }
  if (fileName.toLowerCase() === HOST_SWF) {
    const host = loadTourHost()
    if (!host) {
      send(res, 404, 'Arquivo do tour não encontrado', 'text/plain; charset=utf-8')
      return
    }
    sendSwf(res, method, host)
    return
  }
  const found = findTourFile(fileName)
  if (!found) {
    if (fileName.toLowerCase() === 'mslogo.swf') {
      sendSwf(res, method, emptySwf())
      return
    }
    send(res, 404, 'Arquivo do tour não encontrado', 'text/plain; charset=utf-8')
    return
  }
  const data = readFileSync(found)
  const type = fileName.toLowerCase().endsWith('.txt') ? 'text/plain; charset=utf-8' : 'application/x-shockwave-flash'
  res.statusCode = 200
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Length', String(data.length))
  res.end(method === 'HEAD' ? undefined : data)
}

export function tourContentPlugin(): Plugin {
  return {
    name: 'itm-tour-content',
    configureServer(server) {
      server.middlewares.use(handle)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle)
    },
  }
}
