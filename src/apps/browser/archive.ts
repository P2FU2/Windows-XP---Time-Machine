import { HistoricalEngine } from '../../os/historical/engine'
import type { HistoryDoc, TrackMeta, Universe } from '../../world/types'

export const HOME_URL = 'about:home'
export const GOOGLE_URL = 'http://google.local'

export interface ArchiveHit {
  id: string
  title: string
  description: string
  url: string
  publishedAt: string
  kind: HistoryDoc['kind']
  category: string
  keywords: string[]
}

export interface LocalSite {
  url: string
  title: string
  description: string
  publishedAt: string
  keywords: string[]
  appHint: string
}

export const LOCAL_SITES: LocalSite[] = [
  {
    url: 'http://google.local',
    title: 'Google',
    description: 'Página de busca da simulação. Correspondente histórico: Google.',
    publishedAt: '1998-09-04',
    keywords: ['buscaweb', 'google', 'pesquisa', 'busca'],
    appHint: 'Abra o Google para pesquisar páginas antigas.',
  },
  {
    url: 'http://sketchy.local',
    title: 'Sketchy Website',
    description: 'Site duvidoso da simulação, cheio de janelas e promessas.',
    publishedAt: '2001-01-01',
    keywords: ['sketchy', 'website', 'pop-up'],
    appHint: 'Página fictícia da simulação.',
  },
  {
    url: 'http://antivirus.local',
    title: 'FREE AntiVirus!!! (100% REAL)',
    description: 'Anúncio antigo de antivírus gratuito. Nada é baixado de verdade.',
    publishedAt: '2002-06-01',
    keywords: ['antivirus', 'gratis', 'download'],
    appHint: 'Página fictícia da simulação.',
  },
  {
    url: 'http://theoldnet.local',
    title: 'TheOldNet',
    description: 'Portal da simulação para revisitar páginas antigas.',
    publishedAt: '2003-01-01',
    keywords: ['theoldnet', 'old', 'web', 'arquivo'],
    appHint: 'Página fictícia da simulação.',
  },
  {
    url: 'http://lanhouse.local',
    title: 'Lan house do bairro',
    description: 'Blog fictício da simulação sobre uma lan house de bairro.',
    publishedAt: '2007-03-01',
    keywords: ['lan', 'house', 'lanhouse', 'jogos', 'bairro'],
    appHint: 'Página fictícia da simulação.',
  },
]

export function searchUrl(query: string): string {
  return `${GOOGLE_URL}/search?q=${encodeURIComponent(query.trim())}`
}

function googleHost(hostname: string): boolean {
  return hostname === 'google.local' || hostname === 'buscaweb.local'
}

export function queryFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (!googleHost(parsed.hostname)) return null
    if (parsed.pathname === '/search' || parsed.searchParams.has('q')) return parsed.searchParams.get('q')
    return null
  } catch {
    return null
  }
}

export function isHomeUrl(url: string): boolean {
  const value = url.trim().toLowerCase()
  return value === 'about:home' || value === 'about:home/'
}

export function isGoogleUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return googleHost(parsed.hostname) && (parsed.pathname === '/' || parsed.pathname === '') && !parsed.searchParams.has('q')
  } catch {
    return url === GOOGLE_URL || url === 'http://google.local/' || url === 'http://buscaweb.local' || url === 'http://buscaweb.local/'
  }
}

export function isLocalUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith('.local')
  } catch {
    return url.includes('.local')
  }
}

export function isModernUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) && !isLocalUrl(url)
}

export function looksLikeAddress(raw: string): boolean {
  const value = raw.trim()
  return /^https?:\/\//i.test(value) || value.includes('.')
}

export function normalizeModernAddress(raw: string): string {
  if (typeof raw !== 'string') return HOME_URL
  const value = raw.trim()
  if (!value) return HOME_URL
  if (value.toLowerCase().startsWith('about:')) return value.toLowerCase()
  if (/^https?:\/\//i.test(value) || value.toLowerCase().startsWith('partilha://')) return value
  if (/\s/.test(value) || !value.includes('.')) return `https://www.google.com/search?q=${encodeURIComponent(value)}`
  return `https://${value}`
}

export function normalizeAddress(raw: string): string {
  if (typeof raw !== 'string') return HOME_URL
  const value = raw.trim()
  if (!value) return HOME_URL
  const lower = value.toLowerCase()
  if (lower.startsWith('about:')) return lower
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('partilha://')) return value
  if (/\s/.test(value) || !value.includes('.')) return searchUrl(value)
  if (lower.includes('.local')) return `http://${value.replace(/^https?:\/\//i, '')}`
  return `https://${value}`
}

function haystack(parts: Array<string | number | undefined>): string {
  return parts
    .filter((part) => part !== undefined)
    .join(' ')
    .toLowerCase()
}

function tokenMatches(text: string, token: string): boolean {
  if (token.length <= 2 || /^\d+$/.test(token)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, 'u').test(text)
  }
  return text.includes(token)
}

function matches(text: string, query: string): boolean {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => tokenMatches(text, token))
}

export function indexArchive(universe: Universe, date: string): ArchiveHit[] {
  const docs = HistoricalEngine.filterByDate(universe.history, date).map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    url: item.url,
    publishedAt: item.publishedAt,
    kind: item.kind,
    category: item.category,
    keywords: item.keywords,
  }))
  const sites = HistoricalEngine.filterByDate(LOCAL_SITES, date).map((site) => ({
    id: `site_${site.url}`,
    title: site.title,
    description: site.description,
    url: site.url,
    publishedAt: site.publishedAt,
    kind: 'fictional' as const,
    category: 'Sites',
    keywords: site.keywords,
  }))
  const tracks = HistoricalEngine.filterByDate(universe.tracks, date)
    .slice(0, 400)
    .map((item: TrackMeta) => ({
      id: item.id,
      title: `${item.artist} — ${item.title}`,
      description: `${item.album} · ${item.year} · ${item.genre} · metadados da simulação`,
      url: `partilha://faixa/${item.id}`,
      publishedAt: item.publishedAt,
      kind: 'fictional' as const,
      category: 'Música',
      keywords: [item.artist, item.title, item.album, item.genre],
    }))
  return [...docs, ...sites, ...tracks]
}

export function searchArchive(universe: Universe, date: string, query: string): ArchiveHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const seen = new Set<string>()
  return indexArchive(universe, date)
    .filter((item) => matches(haystack([item.title, item.description, item.url, item.category, item.publishedAt, ...item.keywords]), q))
    .filter((item) => {
      if (seen.has(item.url)) return false
      seen.add(item.url)
      return true
    })
    .slice(0, 40)
}

export function localSiteFor(url: string): LocalSite | undefined {
  try {
    const host = new URL(url).hostname
    return LOCAL_SITES.find((site) => new URL(site.url).hostname === host)
  } catch {
    return LOCAL_SITES.find((site) => url.includes(site.url.replace('http://', '')))
  }
}
