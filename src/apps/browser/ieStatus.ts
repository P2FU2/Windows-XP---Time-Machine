import type { Language } from '../../shared/types'
import { loc } from '../../shared/i18n'

export function locateHost(url: string): string {
  try {
    return new URL(url).host || url
  } catch {
    return url.replace(/^https?:\/\//i, '').split('/')[0] || url
  }
}

export function locatingStatus(language: Language, url: string): string {
  const host = locateHost(url)
  return loc(language, `Localizando o site: ${host}`, `Finding site: ${host}`, `Buscando el sitio: ${host}`)
}

export function doneStatus(language: Language): string {
  return loc(language, 'Concluído', 'Done', 'Listo')
}

export function errorWindowTitle(language: Language, browserName: string): string {
  return loc(
    language,
    `Servidor não encontrado - ${browserName}`,
    `Server not found - ${browserName}`,
    `Servidor no encontrado - ${browserName}`,
  )
}
