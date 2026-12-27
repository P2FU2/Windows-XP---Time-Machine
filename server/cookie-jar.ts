interface StoredCookie {
  name: string
  value: string
  domain: string
  path: string
  expires?: number
  httpOnly: boolean
  secure: boolean
}

const jars = new Map<string, StoredCookie[]>()

function hostKey(hostname: string): string {
  return hostname.toLowerCase()
}

function defaultPath(url: URL): string {
  const path = url.pathname || '/'
  if (!path.startsWith('/')) return '/'
  const cut = path.lastIndexOf('/')
  return cut <= 0 ? '/' : path.slice(0, cut)
}

function domainMatches(hostname: string, domain: string): boolean {
  const host = hostname.toLowerCase()
  const target = domain.toLowerCase().replace(/^\./, '')
  return host === target || host.endsWith(`.${target}`)
}

function pathMatches(pathname: string, cookiePath: string): boolean {
  if (pathname === cookiePath) return true
  if (!pathname.startsWith(cookiePath)) return false
  return cookiePath.endsWith('/') || pathname.charAt(cookiePath.length) === '/'
}

function parseCookie(raw: string, url: URL): StoredCookie | null {
  const parts = raw.split(';').map((item) => item.trim()).filter(Boolean)
  const pair = parts.shift()
  if (!pair) return null
  const eq = pair.indexOf('=')
  if (eq <= 0) return null
  const cookie: StoredCookie = {
    name: pair.slice(0, eq).trim(),
    value: pair.slice(eq + 1).trim(),
    domain: url.hostname.toLowerCase(),
    path: defaultPath(url),
    httpOnly: false,
    secure: false,
  }
  for (const part of parts) {
    const sep = part.indexOf('=')
    const key = (sep >= 0 ? part.slice(0, sep) : part).trim().toLowerCase()
    const value = sep >= 0 ? part.slice(sep + 1).trim() : ''
    if (key === 'domain' && value) cookie.domain = value.toLowerCase().replace(/^\./, '')
    if (key === 'path' && value.startsWith('/')) cookie.path = value
    if (key === 'expires') {
      const time = Date.parse(value)
      if (!Number.isNaN(time)) cookie.expires = time
    }
    if (key === 'max-age') {
      const seconds = Number(value)
      if (Number.isFinite(seconds)) cookie.expires = Date.now() + seconds * 1000
    }
    if (key === 'httponly') cookie.httpOnly = true
    if (key === 'secure') cookie.secure = true
  }
  if (!domainMatches(url.hostname, cookie.domain)) return null
  return cookie
}

function alive(cookie: StoredCookie): boolean {
  return cookie.expires === undefined || cookie.expires > Date.now()
}

function jarFor(domain: string): StoredCookie[] {
  const key = hostKey(domain)
  const current = (jars.get(key) ?? []).filter(alive)
  jars.set(key, current)
  return current
}

function cookiesFor(url: URL): StoredCookie[] {
  const found: StoredCookie[] = []
  for (const [domain, list] of jars) {
    const aliveCookies = list.filter(alive)
    jars.set(domain, aliveCookies)
    for (const cookie of aliveCookies) {
      if (domainMatches(url.hostname, cookie.domain) && pathMatches(url.pathname || '/', cookie.path)) found.push(cookie)
    }
  }
  return found
}

export function storeSetCookie(url: URL, headers: string[]): void {
  for (const header of headers) {
    const parsed = parseCookie(header, url)
    if (!parsed) continue
    const key = hostKey(parsed.domain)
    const list = jarFor(key).filter((item) => !(item.name === parsed.name && item.path === parsed.path && item.domain === parsed.domain))
    if (parsed.value && alive(parsed)) list.push(parsed)
    jars.set(key, list)
  }
}

export function cookieHeaderFor(url: URL): string {
  return cookiesFor(url)
    .filter((cookie) => !cookie.secure || url.protocol === 'https:')
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ')
}

export function documentCookies(url: URL): string {
  return cookiesFor(url)
    .filter((cookie) => !cookie.httpOnly)
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ')
}

export function setDocumentCookie(url: URL, raw: string): void {
  const parsed = parseCookie(raw, url)
  if (!parsed || parsed.httpOnly) return
  storeSetCookie(url, [raw.replace(/;\s*httponly/gi, '')])
}

export function clearCookieJar(): void {
  jars.clear()
}
