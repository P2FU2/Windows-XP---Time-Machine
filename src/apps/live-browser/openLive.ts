import { normalizeModernAddress } from '../browser/archive'

export function officialBrowseUrl(raw: string): string | null {
  const value = raw.trim()
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:/i.test(value)) return null
  const next = normalizeModernAddress(value)
  if (!next || next.toLowerCase().startsWith('about:')) return null
  try {
    const parsed = new URL(next)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    const host = parsed.hostname.toLowerCase()
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function isLocalBrowseUrl(raw: string): boolean {
  try {
    const value = raw.trim()
    if (!value || value.toLowerCase().startsWith('about:')) return true
    const parsed = new URL(value.includes('://') ? value : `http://${value}`)
    const host = parsed.hostname.toLowerCase()
    return host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')
  } catch {
    return false
  }
}

export function openOfficialPage(url: string, windowName: string): boolean {
  const target = officialBrowseUrl(url)
  if (!target) return false
  const link = document.createElement('a')
  link.href = target
  link.target = windowName
  link.rel = 'opener'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  return true
}
