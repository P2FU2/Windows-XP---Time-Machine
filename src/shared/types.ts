export type OsFlavor = 'retro-xp' | 'retro-7'
export type ClockMode = 'fixed' | 'realtime' | 'accelerated'
export type Language = 'pt' | 'en' | 'es'
export type InternetSpeed = 'dialup' | '256' | '512' | '1m' | '5m' | '10m' | 'instant'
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
export type Intensity = 'low' | 'medium' | 'high'
export type PowerState = 'off' | 'booting' | 'login' | 'desktop' | 'locked' | 'sleeping' | 'shutting-down' | 'restarting'
export type NodeKind = 'folder' | 'file' | 'shortcut'
export type ClipboardMode = 'copy' | 'cut'
export type SortKey = 'name' | 'size' | 'type' | 'date'
export type VirtualResolution = 'native' | '800x600' | '1024x768' | '1280x1024'
export type CursorStyle = 'default' | 'retro' | 'large'
export type WallpaperFit = 'center' | 'tile' | 'stretch'
export type FontSizePref = 'normal' | 'large' | 'xlarge'
export type WindowStylePref = 'xp' | 'classic'

export type AppId =
  | 'explorer'
  | 'recycle'
  | 'notepad'
  | 'calculator'
  | 'prompt'
  | 'paint'
  | 'viewer'
  | 'control-panel'
  | 'security-center'
  | 'user-accounts'
  | 'minesweeper'
  | 'solitaire'
  | 'freecell'
  | 'hearts'
  | 'spider'
  | 'pinball'
  | 'memory'
  | 'sudoku'
  | 'peg'
  | 'social'
  | 'messenger'
  | 'mail'
  | 'music'
  | 'browser'
  | 'live-browser'
  | 'search'
  | 'isoworld'
  | 'winterworld'
  | 'gameportal'
  | 'video'
  | 'player'
  | 'icq'
  | 'outlook'
  | 'companion'
  | 'mirc'
  | 'raidcall'
  | 'empires'
  | 'tecnico'
  | 'display'
  | 'datetime'
  | 'taskbar'
  | 'information'
  | 'emu-library'
  | 'emu-player'
  | 'flash-player'
  | 'file-transfer'
  | 'download'
  | 'tour'
  | 'winrar'
  | 'redator'
  | 'planilha'
  | 'apresentacao'
  | 'caderno'
  | 'tabelas'
  | 'wine'

export interface UserProfile {
  id: string
  name: string
  username: string
  nickname: string
  birthDate: string
  location: string
  avatar: string
  interests: string[]
  musicPrefs: string[]
  favoriteGames: string[]
  personality: string
}

export interface ExperienceSettings {
  virtualFriends: number
  messageFrequency: Intensity
  networkActivity: Intensity
  timeSpeed: number
  internetSpeed: InternetSpeed
  sounds: boolean
  language: Language
  historicalFidelity: Intensity
  allowModernWeb: boolean
  browserModel: BrowserModelId
  showBrowserBar: boolean
  quickLaunchWidth: number
  quickLaunchItems: string[]
}

export interface SystemSettings {
  os: OsFlavor
  wallpaperId: string
  wallpaperCustom: string
  wallpaperFit: WallpaperFit
  desktopColor: string
  hiddenDesktopIds: string[]
  themeId: string
  windowColor: string
  windowStyle: WindowStylePref
  fontSize: FontSizePref
  transparency: number
  virtualResolution: VirtualResolution
  screensaver: boolean
  screensaverIdleMs: number
  volume: number
  cursor: CursorStyle
  language: Language
  taskbarLocked: boolean
  taskbarAutoHide: boolean
  taskbarAlwaysOnTop: boolean
  taskbarGroupButtons: boolean
  taskbarShowQuickLaunch: boolean
  taskbarShowClock: boolean
  taskbarHideInactiveIcons: boolean
  showLanguageBar: boolean
}

export interface ClockSnapshot {
  mode: ClockMode
  historicalMs: number
  realAnchorMs: number
  accelerateFactor: number
}

export interface VfsNode {
  id: string
  parentId: string | null
  name: string
  kind: NodeKind
  mime: string
  size: number
  createdAt: number
  modifiedAt: number
  historicalDate: string
  content: string
  blobId: string | null
  targetId: string | null
  appId: AppId | null
  deleted: boolean
  originalParentId: string | null
  desktopX: number | null
  desktopY: number | null
  system: boolean
  iconBlobId?: string | null
}

export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface WindowRecord {
  id: string
  appId: AppId
  title: string
  x: number
  y: number
  width: number
  height: number
  minWidth: number
  minHeight: number
  z: number
  minimized: boolean
  maximized: boolean
  prevBounds: WindowBounds | null
  payload: Record<string, string>
  icon?: string
}

export interface NotificationItem {
  id: string
  title: string
  body: string
  createdAt: number
  read: boolean
}

export interface GameScore {
  gameId: string
  best: number
  plays: number
  wins: number
  updatedAt: number
}

export interface ClipboardState {
  mode: ClipboardMode
  ids: string[]
}

export interface SessionFlags {
  setupComplete: boolean
  power: PowerState
  currentUserId: string | null
}

export interface BackupPayload {
  version: 1
  exportedAt: number
  users: UserProfile[]
  experience: ExperienceSettings
  settings: SystemSettings
  clock: ClockSnapshot
  files: VfsNode[]
  blobs: { id: string; data?: string; blob?: Blob }[]
  scores: GameScore[]
  session: SessionFlags
}

export const FUTURE_APP_IDS: AppId[] = [
  'social',
  'messenger',
  'mail',
  'music',
  'browser',
  'search',
  'gameportal',
  'icq',
  'outlook',
  'companion',
  'mirc',
]

export const PHASE1_APP_IDS: AppId[] = [
  'explorer',
  'recycle',
  'notepad',
  'calculator',
  'prompt',
  'paint',
  'viewer',
  'control-panel',
  'minesweeper',
  'solitaire',
  'freecell',
  'hearts',
  'spider',
  'pinball',
]
