export type EmulationEngineId =
  | 'jsdos'
  | 'emulatorjs'
  | 'ruffle'
  | 'v86'
  | 'wasm'
  | 'iframe'
  | 'stream'
  | 'wc3-wasm'
  | 'webxash'
  | 'diabloweb'
  | 'openlara'
  | 'most-wanted'

export type EmulationRuntime = 'emulation' | 'wasm' | 'web' | 'stream'

export type EmulationFamily = 'web' | 'wasm' | 'emulation' | 'stream'

export type EmulationLicense =
  | 'original-project'
  | 'user-upload'
  | 'GPL-2.0'
  | 'GPL-3.0'
  | 'MIT'
  | 'MIT OR Apache-2.0'
  | 'BSD-2-Clause'
  | 'LGPL-3.0'

export interface EmulationCapabilities {
  fullscreen: boolean
  localSave: boolean
  multiplayer: boolean
  pause: boolean
}

export interface EmulationEngineInfo {
  id: EmulationEngineId
  name: string
  systems: string[]
  path: string
  license: string
  homepage: string
}

export interface EmulationGame {
  id: string
  title: string
  engine: EmulationEngineId
  system: string
  platform?: string
  year?: number
  cover?: string
  content: string
  core?: string
  license: string
  saves: boolean
  input: string[]
  user?: boolean
  blobId?: string
  coverBlobId?: string
  format?: string
  limitations?: string
  playable?: boolean
  launchMode?: 'embed' | 'external'
  sourceUrl?: string
  family?: EmulationFamily
  windowsInstaller?: boolean
  desktopId?: string
  runtime?: EmulationRuntime
  requiresGameFiles?: boolean
  requiresAuthorizedUrl?: boolean
  capabilities?: EmulationCapabilities
  fallbackRuntime?: EmulationRuntime
  attached?: boolean
}

export interface EmulationStorage {
  mode: 'local' | 'remote'
  baseUrl: string
}

export interface EmulationCatalog {
  version: number
  title: string
  storage: EmulationStorage
  engines: EmulationEngineInfo[]
  games: EmulationGame[]
}

export interface EmulationImportMeta {
  title?: string
  year?: number
  platform?: string
  cover?: File | null
  limitations?: string
}

export interface EmulationUrlDraft {
  title: string
  url: string
  year?: number
  platform?: string
  launchMode: 'embed' | 'external'
  limitations?: string
  family?: EmulationFamily
  cover?: File | null
}

export interface EmulationLicenseRecord {
  id: string
  component: string
  license: string
  origin: string
  hosted: string
  files: string[]
  notes: string
}

export interface EmulationLicenseRegistry {
  version: number
  policy: string
  integrations: EmulationLicenseRecord[]
}

export interface CatalogSlotAttachment {
  blobId?: string
  format?: string
  sourceUrl?: string
  launchMode?: 'embed' | 'external'
  fileName?: string
}

export const ENGINE_IDS: EmulationEngineId[] = [
  'jsdos',
  'emulatorjs',
  'ruffle',
  'v86',
  'wasm',
  'iframe',
  'stream',
  'wc3-wasm',
  'webxash',
  'diabloweb',
  'openlara',
  'most-wanted',
]

export const MAX_GAME_IMPORT_BYTES = 16 * 1024 * 1024 * 1024
export const MAX_COVER_IMPORT_BYTES = 4 * 1024 * 1024

export const WASM_PORT_ENGINES: EmulationEngineId[] = ['wasm', 'wc3-wasm', 'webxash', 'diabloweb', 'openlara', 'most-wanted']

export function familyForEngine(engine: EmulationEngineId): EmulationFamily {
  if (engine === 'iframe') return 'web'
  if (WASM_PORT_ENGINES.includes(engine)) return 'wasm'
  if (engine === 'stream') return 'stream'
  return 'emulation'
}

export function runtimeForEngine(engine: EmulationEngineId): EmulationRuntime {
  return familyForEngine(engine)
}
