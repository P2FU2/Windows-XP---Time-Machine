import { getDb } from '../../data/db'
import type { AppId } from '../../shared/types'
import { isAudioMime, isHtmlMime, isImageMime, isPdfMime, isTextMime, isVideoMime, isZipName } from '../../shared/format'
import { matchFileName } from '../../emulation/inspect'

const KEY = 'file-associations'

export interface FileAssociation {
  ext: string
  appId: AppId
}

const DEFAULTS: FileAssociation[] = [
  { ext: '.txt', appId: 'notepad' },
  { ext: '.md', appId: 'notepad' },
  { ext: '.png', appId: 'viewer' },
  { ext: '.jpg', appId: 'viewer' },
  { ext: '.jpeg', appId: 'viewer' },
  { ext: '.gif', appId: 'viewer' },
  { ext: '.webp', appId: 'viewer' },
  { ext: '.bmp', appId: 'viewer' },
  { ext: '.ico', appId: 'viewer' },
  { ext: '.svg', appId: 'viewer' },
  { ext: '.pdf', appId: 'viewer' },
  { ext: '.mp3', appId: 'player' },
  { ext: '.wav', appId: 'player' },
  { ext: '.ogg', appId: 'player' },
  { ext: '.mp4', appId: 'viewer' },
  { ext: '.webm', appId: 'viewer' },
  { ext: '.html', appId: 'browser' },
  { ext: '.htm', appId: 'browser' },
  { ext: '.swf', appId: 'flash-player' },
  { ext: '.zip', appId: 'winrar' },
  { ext: '.exe', appId: 'wine' },
  { ext: '.msi', appId: 'wine' },
  { ext: '.docx', appId: 'redator' },
  { ext: '.doc', appId: 'redator' },
  { ext: '.odt', appId: 'redator' },
  { ext: '.rtf', appId: 'redator' },
  { ext: '.xlsx', appId: 'planilha' },
  { ext: '.xls', appId: 'planilha' },
  { ext: '.ods', appId: 'planilha' },
  { ext: '.csv', appId: 'planilha' },
  { ext: '.pptx', appId: 'apresentacao' },
  { ext: '.ppt', appId: 'apresentacao' },
  { ext: '.odp', appId: 'apresentacao' },
  { ext: '.cad', appId: 'caderno' },
  { ext: '.tab', appId: 'tabelas' },
]

export const OPEN_WITH_APPS: { id: AppId; label: string; keys: string[] }[] = [
  { id: 'notepad', label: 'Bloco de notas', keys: ['notepad', 'bloco', 'bloco de notas'] },
  { id: 'viewer', label: 'Visualizador', keys: ['viewer', 'visualizador'] },
  { id: 'player', label: 'Windows Media Player', keys: ['player', 'media', 'windows media player'] },
  { id: 'music', label: 'BearShare', keys: ['music', 'bearshare', 'bear share'] },
  { id: 'browser', label: 'Navegador', keys: ['browser', 'navegador'] },
  { id: 'live-browser', label: 'Navegador atual', keys: ['live-browser', 'navegador atual', 'navegador-atual'] },
  { id: 'paint', label: 'Paint', keys: ['paint'] },
  { id: 'emu-library', label: 'Biblioteca de jogos', keys: ['emu-library', 'biblioteca', 'biblioteca de jogos'] },
  { id: 'flash-player', label: 'Flash Player', keys: ['flash-player', 'flash', 'flash player'] },
  { id: 'winrar', label: 'WinRAR', keys: ['winrar', 'rar'] },
  { id: 'wine', label: 'Programas Windows', keys: ['wine', 'windows', 'exe'] },
  { id: 'redator', label: 'Redator', keys: ['redator', 'writer'] },
  { id: 'planilha', label: 'Planilha', keys: ['planilha', 'spreadsheet'] },
  { id: 'apresentacao', label: 'Apresentação', keys: ['apresentacao', 'presentation'] },
  { id: 'caderno', label: 'Caderno', keys: ['caderno', 'notebook'] },
  { id: 'tabelas', label: 'Tabelas', keys: ['tabelas', 'tables'] },
]

export function extensionOf(name: string): string {
  const match = /\.[^.]+$/.exec(name.toLowerCase())
  return match?.[0] ?? ''
}

export function parseOpenWithApp(raw: string): AppId | null {
  const needle = raw.trim().toLowerCase()
  return OPEN_WITH_APPS.find((item) => item.id === needle || item.keys.includes(needle))?.id ?? null
}

export async function loadAssociations(): Promise<FileAssociation[]> {
  const stored = await (await getDb()).get('kv', KEY)
  return Array.isArray(stored) ? (stored as FileAssociation[]) : DEFAULTS
}

export async function saveAssociation(ext: string, appId: AppId): Promise<void> {
  const current = await loadAssociations()
  const next = [...current.filter((item) => item.ext !== ext), { ext, appId }]
  await (await getDb()).put('kv', next, KEY)
}

export function defaultAppFor(name: string, mime: string): AppId | null {
  if (isHtmlMime(mime, name)) return 'browser'
  if (isTextMime(mime, name)) return 'notepad'
  if (isImageMime(mime, name) || isPdfMime(mime, name) || isVideoMime(mime, name)) return 'viewer'
  if (isAudioMime(mime, name)) return 'player'
  if (isZipName(name)) return 'winrar'
  if (/\.(exe|msi)$/i.test(name)) return 'wine'
  if (/\.(docx|doc|odt|rtf)$/i.test(name)) return 'redator'
  if (/\.(xlsx|xls|ods|csv)$/i.test(name)) return 'planilha'
  if (/\.(pptx|ppt|odp)$/i.test(name)) return 'apresentacao'
  if (/\.cad$/i.test(name)) return 'caderno'
  if (/\.tab$/i.test(name)) return 'tabelas'
  if (/\.swf$/i.test(name) || mime.includes('shockwave-flash')) return 'flash-player'
  if (matchFileName(name) || name.toLowerCase().endsWith('.zip')) return 'emu-library'
  return null
}

export async function appForFile(name: string, mime: string): Promise<AppId | null> {
  const ext = extensionOf(name)
  const stored = await loadAssociations()
  return stored.find((item) => item.ext === ext)?.appId ?? defaultAppFor(name, mime)
}
