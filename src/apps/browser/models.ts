import type { OsFlavor } from '../../shared/types'
import { isOnOrBefore } from '../../os/historical/engine'
import { IE8_RELEASE, IE9_RELEASE, isRetro7Available } from '../../os/historical/catalog'

export type BrowserModelId =
  | 'auto'
  | 'mosaic'
  | 'netscape4'
  | 'ie5'
  | 'ie6'
  | 'ie7'
  | 'firefox2'
  | 'opera9'
  | 'firefox3'
  | 'ie8'
  | 'ie9'

export type BrowserSkin = 'mosaic' | 'netscape' | 'ie5' | 'ie6' | 'ie7' | 'ie8' | 'ie9' | 'firefox' | 'opera'

export interface BrowserModel {
  id: Exclude<BrowserModelId, 'auto'>
  name: string
  historicalName: string
  released: string
  skin: BrowserSkin
  tabs: boolean
  linksBar: boolean
  throbber: boolean
  addressLabel: string
  goLabel: string
}

export const BROWSER_MODELS: BrowserModel[] = [
  { id: 'mosaic', name: 'Mosaico', historicalName: 'NCSA Mosaic', released: '1993-04-22', skin: 'mosaic', tabs: false, linksBar: false, throbber: false, addressLabel: 'Documento', goLabel: 'Abrir' },
  { id: 'netscape4', name: 'Navegante 4', historicalName: 'Netscape Navigator 4', released: '1997-06-11', skin: 'netscape', tabs: false, linksBar: true, throbber: true, addressLabel: 'Local', goLabel: 'Ir' },
  { id: 'ie5', name: 'Navegador 5', historicalName: 'Internet Explorer 5', released: '1999-03-18', skin: 'ie5', tabs: false, linksBar: true, throbber: true, addressLabel: 'Endereço', goLabel: 'Ir' },
  { id: 'ie6', name: 'Navegador 6', historicalName: 'Internet Explorer 6', released: '2001-08-27', skin: 'ie6', tabs: false, linksBar: true, throbber: true, addressLabel: 'Endereço', goLabel: 'Ir' },
  { id: 'ie7', name: 'Navegador 7', historicalName: 'Internet Explorer 7', released: '2006-10-18', skin: 'ie7', tabs: false, linksBar: true, throbber: true, addressLabel: 'Endereço', goLabel: 'Ir' },
  { id: 'firefox2', name: 'Raposa 2', historicalName: 'Mozilla Firefox 2', released: '2006-10-24', skin: 'firefox', tabs: false, linksBar: false, throbber: true, addressLabel: '', goLabel: 'Ir' },
  { id: 'opera9', name: 'Opera 9', historicalName: 'Opera 9', released: '2006-06-20', skin: 'opera', tabs: false, linksBar: false, throbber: true, addressLabel: '', goLabel: 'Ir' },
  { id: 'firefox3', name: 'Raposa 3', historicalName: 'Mozilla Firefox 3', released: '2008-06-17', skin: 'firefox', tabs: false, linksBar: false, throbber: true, addressLabel: '', goLabel: 'Ir' },
  { id: 'ie8', name: 'Navegador 8', historicalName: 'Internet Explorer 8', released: IE8_RELEASE, skin: 'ie8', tabs: false, linksBar: true, throbber: true, addressLabel: 'Endereço', goLabel: 'Ir' },
  { id: 'ie9', name: 'Navegador 9', historicalName: 'Internet Explorer 9', released: IE9_RELEASE, skin: 'ie9', tabs: false, linksBar: false, throbber: false, addressLabel: '', goLabel: 'Ir' },
]

export function defaultBrowserModel(os: OsFlavor, date: string): Exclude<BrowserModelId, 'auto'> {
  if (os === 'retro-7' && isRetro7Available(date) && isOnOrBefore(IE9_RELEASE, date)) return 'ie9'
  if (os === 'retro-xp') return 'ie6'
  if (isOnOrBefore(IE8_RELEASE, date)) return 'ie8'
  if (isOnOrBefore('2006-10-18', date)) return 'ie7'
  return 'ie6'
}

export function isBrowserModelAvailable(id: Exclude<BrowserModelId, 'auto'>, os: OsFlavor, date: string): boolean {
  const model = BROWSER_MODELS.find((item) => item.id === id)
  if (!model) return false
  if (id === 'ie9' && (os !== 'retro-7' || !isRetro7Available(date))) return false
  return isOnOrBefore(model.released, date)
}

export function availableBrowserModels(os: OsFlavor, date: string): BrowserModel[] {
  return BROWSER_MODELS.filter((model) => isBrowserModelAvailable(model.id, os, date))
}

export function resolveBrowserModel(requested: BrowserModelId | undefined, os: OsFlavor, date: string): BrowserModel {
  const fallback = defaultBrowserModel(os, date)
  const id = requested && requested !== 'auto' && isBrowserModelAvailable(requested, os, date) ? requested : fallback
  return BROWSER_MODELS.find((model) => model.id === id) ?? BROWSER_MODELS.find((model) => model.id === 'ie6')!
}

export function browserModelLabel(model: BrowserModel): string {
  return `${model.name} · correspondente: ${model.historicalName}`
}
