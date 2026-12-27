import { PHRASES } from './phrases'
import type { Language, VfsNode } from './types'
import { ROOT_IDS } from './ids'
import { t, type I18nKey } from './i18n'

const REVERSE = new Map<string, string>()
for (const [pt, row] of Object.entries(PHRASES)) {
  if (row.en) REVERSE.set(row.en, pt)
  if (row.es) REVERSE.set(row.es, pt)
}

export function ui(language: Language, text: string): string {
  if (!text || language === 'pt') return text
  const row = PHRASES[text]
  if (!row) return text
  return language === 'es' ? row.es : row.en
}

export function uiPair(language: Language, ptText: string, enText: string): string {
  if (language === 'pt') return ptText
  if (language === 'en') return enText
  const row = PHRASES[ptText]
  return row?.es || enText
}

const NODE_KEYS: Record<string, I18nKey> = {
  [ROOT_IDS.computer]: 'computer',
  [ROOT_IDS.disk]: 'disk',
  [ROOT_IDS.documents]: 'documents',
  [ROOT_IDS.pictures]: 'pictures',
  [ROOT_IDS.music]: 'music',
  [ROOT_IDS.videos]: 'videos',
  [ROOT_IDS.downloads]: 'downloads',
  [ROOT_IDS.desktop]: 'desktop',
  [ROOT_IDS.programs]: 'programs',
  [ROOT_IDS.recycle]: 'recycle',
  [ROOT_IDS.network]: 'computer',
  [ROOT_IDS.temp]: 'temp',
  'desk-computer': 'computer',
  'desk-docs': 'documents',
  'desk-recycle': 'recycle',
  'desk-network': 'computer',
}

export function localizedNodeName(node: Pick<VfsNode, 'id' | 'name' | 'appId' | 'kind'>, language: Language): string {
  const key = NODE_KEYS[node.id]
  if (key) {
    if (node.id === ROOT_IDS.network || node.id === 'desk-network') {
      return ui(language, 'Meus locais de rede')
    }
    return t(language, key)
  }
  if (node.id === ROOT_IDS.shared) return ui(language, 'Documentos compartilhados')
  if (node.id === ROOT_IDS.floppy) return ui(language, node.name || 'Disquete (A:)')
  if (node.id === ROOT_IDS.cdrom) return ui(language, node.name || 'Unidade de CD (D:)')
  return ui(language, node.name)
}

function translateKnown(language: Language, text: string): string {
  const source = PHRASES[text] ? text : REVERSE.get(text)
  if (!source) return text
  return language === 'pt' ? source : ui(language, source)
}

export function localizedTitle(language: Language, title: string): string {
  if (!title) return title
  const direct = translateKnown(language, title)
  if (direct !== title) return direct
  if (title.includes(' - ')) {
    return title
      .split(' - ')
      .map((part) => translateKnown(language, part))
      .join(' - ')
  }
  return title
}
