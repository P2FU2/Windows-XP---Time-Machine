import type { AppId } from '../shared/types'
import { ROOT_IDS } from '../shared/ids'
import { useVfs } from '../os/vfs/store'

export type IconId =
  | AppId
  | 'computer'
  | 'folder'
  | 'file'
  | 'network'
  | 'documents'
  | 'drive'
  | 'floppy'
  | 'cd'
  | 'shared'
  | 'txt'
  | 'image'
  | 'html'
  | 'pictures'
  | 'music-folder'
  | 'audio'
  | 'videos'
  | 'downloads'
  | 'desktop'
  | 'new-folder'
  | 'publish'
  | 'share-folder'
  | 'rename'
  | 'copy-to'
  | 'move-to'
  | 'properties'
  | 'wine'
  | 'file-redator'
  | 'file-planilha'
  | 'file-apresentacao'
  | 'file-caderno'

export type StartPlaceId =
  | 'documents'
  | 'recent'
  | 'pictures'
  | 'music'
  | 'downloads'
  | 'favorites'
  | 'computer'
  | 'network'
  | 'control'
  | 'defaults'
  | 'printers'
  | 'help'
  | 'search'
  | 'run'
  | 'logoff'
  | 'power'
  | 'all'

const XP = '/icons/xp'

const APP_PNG: Partial<Record<IconId, string>> = {
  explorer: `${XP}/my-computer.png`,
  computer: `${XP}/my-computer.png`,
  recycle: `${XP}/recycle.png`,
  notepad: `${XP}/notepad.png`,
  calculator: `${XP}/calculator.png`,
  prompt: `${XP}/prompt.png`,
  paint: `${XP}/paint.png`,
  viewer: `${XP}/viewer.png`,
  'control-panel': `${XP}/control-panel.png`,
  'security-center': `${XP}/wsc-shield-32.png`,
  'user-accounts': `${XP}/cpl/account.png`,
  display: `${XP}/control-panel.png`,
  taskbar: `${XP}/cpl/taskbar.png`,
  information: `${XP}/information.png`,
  minesweeper: `${XP}/minesweeper.png`,
  solitaire: `${XP}/solitaire.png`,
  freecell: `${XP}/freecell.png`,
  hearts: `${XP}/hearts.png`,
  spider: `${XP}/spider.png`,
  pinball: `${XP}/pinball.png`,
  social: `${XP}/social.png`,
  messenger: `${XP}/messenger.png`,
  mail: `${XP}/mail.png`,
  browser: `${XP}/browser.png`,
  'live-browser': `${XP}/live-browser.png`,
  search: `${XP}/search.png`,
  companion: `${XP}/search.png`,
  gameportal: `${XP}/gameportal.png`,
  'emu-library': `${XP}/gameportal.png`,
  'emu-player': `${XP}/minesweeper.png`,
  'file-transfer': `${XP}/copy-to.png`,
  download: `${XP}/folder.png`,
  'flash-player': `${XP}/flash-player.png`,
  winrar: `${XP}/winrar.png`,
  wine: `${XP}/wine.png`,
  mirc: '/icons/mirc.png',
  redator: '/icons/office/redator.png',
  planilha: '/icons/office/planilha.png',
  apresentacao: '/icons/office/apresentacao.png',
  caderno: '/icons/office/caderno.png',
  tabelas: '/icons/office/tabelas.png',
  'file-redator': '/icons/office/file-redator.png',
  'file-planilha': '/icons/office/file-planilha.png',
  'file-apresentacao': '/icons/office/file-apresentacao.png',
  'file-caderno': '/icons/office/file-caderno.png',
  tour: '/icons/start-emblem.png',
  video: `${XP}/video.png`,
  player: `${XP}/player.png`,
  outlook: `${XP}/outlook.png`,
  folder: `${XP}/folder.png`,
  documents: `${XP}/documents.png`,
  pictures: `${XP}/pictures.png`,
  'music-folder': `${XP}/music-folder.png`,
  videos: `${XP}/videos-folder.png`,
  downloads: `${XP}/folder.png`,
  desktop: `${XP}/desktop.png`,
  'new-folder': `${XP}/new-folder.png`,
  publish: `${XP}/publish.png`,
  'share-folder': `${XP}/share-folder.png`,
  rename: `${XP}/rename.png`,
  'copy-to': `${XP}/copy-to.png`,
  'move-to': `${XP}/move-to.png`,
  properties: `${XP}/properties.png`,
  file: `${XP}/file.png`,
  txt: `${XP}/txt.png`,
  image: `${XP}/jpg.png`,
  music: '/icons/bearshare/app.png',
  audio: `${XP}/music.png`,
  html: `${XP}/html.png`,
  network: `${XP}/network.png`,
  drive: `${XP}/drive.png`,
  floppy: `${XP}/floppy.png`,
  cd: `${XP}/cd.png`,
  shared: `${XP}/shared.png`,
}

const START_PNG: Record<StartPlaceId, string> = {
  documents: `${XP}/documents.png`,
  recent: `${XP}/recent.png`,
  pictures: `${XP}/pictures.png`,
  music: `${XP}/music-folder.png`,
  downloads: `${XP}/folder.png`,
  favorites: `${XP}/favorites.png`,
  computer: `${XP}/my-computer.png`,
  network: `${XP}/network.png`,
  control: `${XP}/control-panel.png`,
  defaults: `${XP}/control-panel.png`,
  printers: `${XP}/printers.png`,
  help: `${XP}/help.png`,
  search: `${XP}/search.png`,
  run: `${XP}/run.png`,
  logoff: `${XP}/logoff.png`,
  power: `${XP}/power.png`,
  all: `${XP}/programs.png`,
}

const TRAY_PNG = {
  volume: `${XP}/volume.png`,
  network: `${XP}/network-tray.png`,
  notify: `${XP}/notify.png`,
} as const

export function fileIconId(node: { mime: string; name: string; appId: string | null }): IconId {
  if (node.appId) return node.appId as IconId
  if (node.mime.startsWith('image/') || /\.(png|jpe?g|gif|bmp|webp)$/i.test(node.name)) return 'image'
  if (node.mime.includes('html') || /\.html?$/i.test(node.name)) return 'html'
  if (node.mime.startsWith('text/') || /\.txt$/i.test(node.name)) return 'txt'
  if (node.mime.startsWith('audio/') || /\.(mp3|wav|ogg)$/i.test(node.name)) return 'audio'
  if (node.mime.includes('shockwave-flash') || /\.swf$/i.test(node.name)) return 'flash-player'
  if (node.mime.includes('zip') || /\.zip$/i.test(node.name)) return 'winrar'
  if (/\.(exe|msi)$/i.test(node.name)) return 'wine'
  if (node.mime.includes('redator') || /\.(docx|doc|odt|rtf)$/i.test(node.name)) return 'file-redator'
  if (node.mime.includes('planilha') || /\.(xlsx|xls|ods|csv)$/i.test(node.name)) return 'file-planilha'
  if (node.mime.includes('apresentacao') || /\.(pptx|ppt|odp)$/i.test(node.name)) return 'file-apresentacao'
  if (node.mime.includes('caderno') || /\.cad$/i.test(node.name)) return 'file-caderno'
  if (node.mime.includes('tabelas') || /\.tab$/i.test(node.name)) return 'tabelas'
  return 'file'
}

function FallbackIcon({ id, size }: { id: IconId; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className="app-icon" aria-hidden="true">
      {id === 'icq' && (
        <>
          <circle cx="16" cy="8" r="4.2" fill="#3dcc4a" />
          <circle cx="23" cy="13" r="4.2" fill="#34b843" />
          <circle cx="21" cy="21" r="4.2" fill="#2ea33c" />
          <circle cx="11" cy="21" r="4.2" fill="#34b843" />
          <circle cx="9" cy="13" r="4.2" fill="#3dcc4a" />
          <circle cx="16" cy="16" r="4.4" fill="#f4d35e" />
        </>
      )}
      {id === 'music' && (
        <>
          <rect x="3" y="6" width="26" height="20" rx="3" fill="#2f6fbf" />
          <circle cx="10" cy="16" r="3" fill="#f4d35e" />
          <circle cx="22" cy="11" r="3" fill="#7ad0ff" />
          <circle cx="22" cy="21" r="3" fill="#7ad0ff" />
        </>
      )}
      {id === 'flash-player' && (
        <>
          <rect x="3" y="3" width="26" height="26" rx="4" fill="#c41230" />
          <path d="M11 9h11v3.2h-7.2V15H21v3.1h-6.2V23H11z" fill="#fff" />
        </>
      )}
    </svg>
  )
}

export function AppIcon({ id, size = 32 }: { id: IconId; size?: number }) {
  const recycleFull = useVfs((s) => Object.values(s.nodes).some((node) => node.parentId === ROOT_IDS.recycle))
  const src = id === 'recycle' ? (recycleFull ? `${XP}/recycle-full.png` : `${XP}/recycle.png`) : APP_PNG[id]
  if (!src) return <FallbackIcon id={id} size={size} />
  return <img className="app-icon" src={src} width={size} height={size} alt="" draggable={false} />
}

export function StartPlaceIcon({ id, size = 22 }: { id: StartPlaceId; size?: number }) {
  return <img className="start-place-icon" src={START_PNG[id]} width={size} height={size} alt="" draggable={false} />
}

export function StartEmblem() {
  return (
    <svg className="start-emblem" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="2" y="3" width="18" height="13" rx="1.5" fill="#e8eef6" stroke="#fff" />
      <rect x="4" y="5" width="14" height="9" fill="#3d8ad4" />
      <rect x="8" y="16" width="6" height="2" fill="#d9dee8" />
      <rect x="6" y="18" width="10" height="2" rx="0.5" fill="#c5ced8" />
    </svg>
  )
}

export function TrayGlyph({ kind }: { kind: 'volume' | 'network' | 'notify' }) {
  return <img className="tray-glyph" src={TRAY_PNG[kind]} width={16} height={16} alt="" draggable={false} />
}

export function ShortcutOverlay({ size = 16 }: { size?: number }) {
  return <img className="shortcut-arrow" src={`${XP}/shortcut.png`} width={size} height={size} alt="" draggable={false} />
}

export function showsShortcutOverlay(node: { id: string; kind: string; appId?: string | null }): boolean {
  if (node.kind !== 'shortcut') return false
  if (node.id === 'desk-recycle' || node.id === 'desk-computer' || node.id === 'desk-docs' || node.id === 'desk-network') return false
  return node.appId !== 'recycle'
}

export function ExplorerToolIcon({ kind }: { kind: 'back' | 'forward' | 'up' | 'search' | 'folders' | 'views' }) {
  const src =
    kind === 'back'
      ? `${XP}/back.png`
      : kind === 'forward'
        ? `${XP}/forward.png`
        : kind === 'up'
          ? `${XP}/up.png`
          : kind === 'search'
            ? `${XP}/search.png`
            : kind === 'folders'
              ? `${XP}/folder.png`
              : `${XP}/views.png`
  return <img className="explorer-tool-icon" src={src} width={22} height={22} alt="" draggable={false} />
}
