const HOST_ALIASES: Record<string, string> = {
  'google.com': 'http://google.local',
  'google.com.br': 'http://google.local',
  'google.pt': 'http://google.local',
  'buscaweb.local': 'http://google.local',
}

export function historicalAlias(url: string): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
    return HOST_ALIASES[host] ?? null
  } catch {
    return null
  }
}

function modernBrowseOrigin(): string {
  if (typeof window === 'undefined') return ''
  const { protocol, hostname, port } = window.location
  const isolated = hostname === '127.0.0.1' ? 'localhost' : hostname === 'localhost' ? '127.0.0.1' : ''
  if (!isolated) return ''
  return `${protocol}//${isolated}${port ? `:${port}` : ''}`
}

export function browseSrc(url: string, date: string, mode: 'archive' | 'modern'): string {
  const origin = mode === 'modern' ? modernBrowseOrigin() : ''
  try {
    const parsed = new URL(url)
    const proto = parsed.protocol.replace(':', '')
    const query = parsed.search ? parsed.search : ''
    return `${origin}/itm-browse/p/${encodeURIComponent(mode)}/${encodeURIComponent(date)}/${proto}/${parsed.host}${parsed.pathname}${query}`
  } catch {
    return `${origin}/itm-browse?mode=${encodeURIComponent(mode)}&date=${encodeURIComponent(date)}&url=${encodeURIComponent(url)}`
  }
}
