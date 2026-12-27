import dns from 'node:dns/promises'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const ipCache = new Map<string, { ip: string; until: number }>()

export interface FetchedPage {
  status: number
  headers: Record<string, string>
  body: Buffer
  url: string
}

function headerMap(headers: http.IncomingHttpHeaders): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') out[key.toLowerCase()] = value
    else if (Array.isArray(value)) out[key.toLowerCase()] = value.join(', ')
  }
  return out
}

function canConnect(ip: string, port: number, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: ip, port })
    const timer = setTimeout(() => {
      socket.destroy()
      resolve(false)
    }, ms)
    socket.once('connect', () => {
      clearTimeout(timer)
      socket.end()
      resolve(true)
    })
    socket.once('error', () => {
      clearTimeout(timer)
      resolve(false)
    })
  })
}

async function candidateIps(hostname: string): Promise<string[]> {
  const ips: string[] = []
  const push = (value: string) => {
    if (value && !ips.includes(value)) ips.push(value)
  }
  try {
    const records = await dns.lookup(hostname, { all: true })
    for (const record of records) push(record.address)
  } catch {
    /* keep going with fallbacks */
  }
  if (hostname === 'web.archive.org' || hostname.endsWith('.archive.org')) {
    try {
      const fallback = await dns.lookup('web-static.archive.org', { all: true })
      for (const record of fallback) push(record.address)
    } catch {
      /* optional fallback host */
    }
  }
  return ips
}

export async function reachableIp(hostname: string): Promise<string | null> {
  const cached = ipCache.get(hostname)
  if (cached && cached.until > Date.now()) return cached.ip
  const port = 443
  for (const ip of await candidateIps(hostname)) {
    if (await canConnect(ip, port, 2500)) {
      ipCache.set(hostname, { ip, until: Date.now() + 10 * 60 * 1000 })
      return ip
    }
  }
  return null
}

function requestOnce(url: URL, ip: string | null, timeoutMs: number): Promise<FetchedPage> {
  const httpsOn = url.protocol === 'https:'
  const lib = httpsOn ? https : http
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        protocol: url.protocol,
        host: ip ?? url.hostname,
        servername: httpsOn ? url.hostname : undefined,
        port: url.port || (httpsOn ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        headers: {
          host: url.host,
          'user-agent': UA,
          accept: '*/*',
          'accept-encoding': 'identity',
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: headerMap(res.headers),
            body: Buffer.concat(chunks),
            url: url.toString(),
          })
        })
      },
    )
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('timeout'))
    })
    req.on('error', reject)
    req.end()
  })
}

export async function archiveFetch(raw: string, timeoutMs = 20000, hops = 0, follow = true): Promise<FetchedPage> {
  const url = new URL(raw)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocol')
  const archiveHost = url.hostname === 'web.archive.org' || url.hostname.endsWith('.archive.org')
  const ip = archiveHost ? await reachableIp(url.hostname) : null
  if (archiveHost && !ip) throw new Error('unreachable')
  const page = await requestOnce(url, ip, timeoutMs)
  const location = page.headers.location
  if (follow && location && page.status >= 300 && page.status < 400 && hops < 8) {
    const next = new URL(location, url)
    if (next.hostname === 'web.archive.org' || next.hostname.endsWith('.archive.org') || next.hostname === url.hostname) {
      return archiveFetch(next.toString(), timeoutMs, hops + 1, follow)
    }
  }
  return page
}

export function decodeBody(body: Buffer, contentType: string): string {
  const charset = /charset=([^;]+)/i.exec(contentType)?.[1]?.trim().replace(/['"]/g, '').toLowerCase()
  if (charset === 'iso-8859-1' || charset === 'latin1' || charset === 'windows-1252') return body.toString('latin1')
  return body.toString('utf8')
}
