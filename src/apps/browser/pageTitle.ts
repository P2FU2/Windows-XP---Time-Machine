import { isGoogleUrl, isHomeUrl, localSiteFor, queryFromUrl } from './archive'

export function pageTitle(url: string): string {
  if (isHomeUrl(url)) return 'Welcome to Internet Explorer'
  if (url === 'about:blank') return 'Página em branco'
  if (isGoogleUrl(url)) return 'Google'
  const query = queryFromUrl(url)
  if (query) return `${query} - Google`
  const site = localSiteFor(url)
  if (site) return site.title
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
