import { persistableClock, useClock } from '../os/clock/store'
import { useSession } from '../os/session/store'
import { useVfs } from '../os/vfs/store'
import { useWindows } from '../os/window-manager/store'
import { useWorld } from '../world/store'
import { useBrowserLibrary } from '../apps/browser/library'
import type { AppId, BackupPayload, VfsNode } from '../shared/types'
import { createSeedFilesystem, extraAppShortcuts } from './seed/filesystem'
import { iconRect, nextDesktopSlot, rectsOverlap } from '../os/desktop/layout'
import { fitQuickLaunchWidth } from '../os/taskbar/quickLaunch'
import { retireNamedGames } from '../emulation/retire'
import { useWineCatalog } from '../wine/catalog'
import { ROOT_IDS } from '../shared/ids'
import { DEFAULT_EXPERIENCE, DEFAULT_SETTINGS } from './seed/defaults'
import { AVATARS, isUploadedAvatar } from './seed/avatars'
import { isUploadedWallpaper } from './seed/wallpapers'
import { getRepositories } from './repositories'
import { getDb } from './db'

const REMOVED_APPS = new Set<AppId>(['memory', 'peg', 'isoworld', 'winterworld', 'video', 'social', 'mail', 'gameportal', 'companion', 'sudoku', 'raidcall', 'empires', 'tecnico'])

async function migrateDesktopShortcuts(): Promise<void> {
  const vfs = useVfs.getState()
  const date = useClock.getState().currentDateString()
  const extras = extraAppShortcuts(date)
  const seed = createSeedFilesystem(date)
  const classic = seed.nodes.filter((node) =>
    node.id === 'desk-network' ||
    node.id === 'desk-computer' ||
    node.id === 'desk-docs' ||
    node.id === 'desk-recycle' ||
    node.id === ROOT_IDS.shared ||
    node.id === ROOT_IDS.floppy ||
    node.id === ROOT_IDS.cdrom ||
    node.id === ROOT_IDS.network ||
    node.id === ROOT_IDS.games ||
    node.id === ROOT_IDS.bearshare ||
    node.id === ROOT_IDS.downloads ||
    node.id.startsWith('game-') ||
    node.id === 'desk-emu' ||
    node.id === 'desk-reactos' ||
    node.id === 'game-reactos' ||
    node.id === 'desk-live' ||
    node.id === 'prog-live' ||
    node.id === 'desk-flash' ||
    node.id === 'desk-transfer' ||
    node.id === 'desk-winrar' ||
    node.id === 'prog-flash' ||
    node.id === 'prog-transfer' ||
    node.id === 'prog-winrar' ||
    node.id === 'desk-redator' ||
    node.id === 'desk-planilha' ||
    node.id === 'desk-apresentacao' ||
    node.id === 'desk-caderno' ||
    node.id === 'desk-tabelas' ||
    node.id === 'prog-redator' ||
    node.id === 'prog-planilha' ||
    node.id === 'prog-apresentacao' ||
    node.id === 'prog-caderno' ||
    node.id === 'prog-tabelas',
  )
  const removedIds = Object.values(vfs.nodes)
    .filter((node) => node.id === 'desk-busca' || node.id === 'desk-circulo' || node.id === 'desk-carta' || node.id === 'desk-jogos' || node.id === 'game-portal' || node.id === 'desk-sudoku' || node.id === 'desk-raidcall' || node.id === 'desk-empires' || node.id === 'desk-tecnico' || node.id === 'game-sudoku' || node.id === 'game-empires' || node.id === 'game-tecnico' || (node.appId != null && REMOVED_APPS.has(node.appId)))
    .map((node) => node.id)
  if (removedIds.length > 0) {
    const repos = getRepositories()
    for (const id of removedIds) await repos.files.delete(id)
    const nextNodes = { ...vfs.nodes }
    for (const id of removedIds) delete nextNodes[id]
    vfs.load(Object.values(nextNodes))
  }
  const windows = useWindows.getState()
  for (const win of windows.windows) {
    if (REMOVED_APPS.has(win.appId)) windows.close(win.id)
  }
  const currentNodes = useVfs.getState().nodes
  const missing = [...extras, ...classic].filter((node) => !currentNodes[node.id])
  const renamed = Object.values(currentNodes).flatMap((node) => {
    if (node.id === 'desk-computer' || node.id === ROOT_IDS.computer) return [{ ...node, name: 'Meu computador', targetId: node.id === 'desk-computer' ? ROOT_IDS.computer : node.targetId }]
    if (node.id === 'desk-docs' || node.id === ROOT_IDS.documents) return [{ ...node, name: 'Meus documentos' }]
    if (node.id === ROOT_IDS.pictures && (node.name === 'Imagens' || node.parentId === ROOT_IDS.disk)) {
      return [{ ...node, name: 'Minhas imagens', parentId: ROOT_IDS.documents }]
    }
    if (node.id === ROOT_IDS.music && (node.name === 'Músicas' || node.parentId === ROOT_IDS.disk)) {
      return [{ ...node, name: 'Minhas músicas', parentId: ROOT_IDS.documents }]
    }
    if (node.id === ROOT_IDS.videos && (node.name === 'Vídeos' || node.parentId === ROOT_IDS.disk)) {
      return [{ ...node, name: 'Meus vídeos', parentId: ROOT_IDS.documents }]
    }
    if (node.id === ROOT_IDS.downloads && (node.deleted || node.parentId !== ROOT_IDS.disk || node.name !== 'Downloads')) {
      return [{ ...node, name: 'Downloads', parentId: ROOT_IDS.disk, deleted: false, system: true }]
    }
    if (node.id === 'desk-recycle' && (node.desktopX == null || node.desktopY == null || (node.desktopX ?? 0) < 200)) {
      return [{ ...node, desktopX: 1180, desktopY: 520 }]
    }
    if (node.id === 'desk-tocador') return [{ ...node, name: 'Windows Media Player' }]
    if (node.id === 'desk-paint') return [{ ...node, name: 'Paint' }]
    if (node.id === 'desk-prompt' || (node.appId === 'prompt' && (node.name === 'Prompt' || node.name === 'Prompt de comando' || node.name === 'Command Prompt'))) return [{ ...node, name: 'cmd' }]
    if (node.id === 'desk-network') return [{ ...node, targetId: ROOT_IDS.network }]
    if (node.id === 'desk-partilha') return [{ ...node, name: 'BearShare' }]
    if (node.id === 'desk-elo' || (node.appId === 'messenger' && node.name === 'Elo')) return [{ ...node, name: 'MSN' }]
    return []
  })
  const working: Record<string, VfsNode> = { ...currentNodes }
  for (const node of renamed) working[node.id] = node
  const placedMissing = missing.map((node) => {
    if (node.parentId !== ROOT_IDS.desktop || node.desktopX == null || node.desktopY == null) {
      working[node.id] = node
      return node
    }
    const taken = Object.values(working).some(
      (other) => other.parentId === ROOT_IDS.desktop && !other.deleted && rectsOverlap(iconRect(node), iconRect(other)),
    )
    const slot = taken ? nextDesktopSlot(working) : null
    const next = slot ? { ...node, desktopX: slot.x, desktopY: slot.y } : node
    working[next.id] = next
    return next
  })
  const moved: VfsNode[] = []
  for (const id of ['desk-flash', 'desk-transfer', 'desk-winrar']) {
    const node = working[id]
    if (!node || node.parentId !== ROOT_IDS.desktop || node.deleted) continue
    const others = { ...working }
    delete others[id]
    const taken = Object.values(others).some(
      (other) => other.parentId === ROOT_IDS.desktop && !other.deleted && rectsOverlap(iconRect(node), iconRect(other)),
    )
    if (!taken) continue
    const slot = nextDesktopSlot(others)
    const next = { ...node, desktopX: slot.x, desktopY: slot.y }
    working[id] = next
    moved.push(next)
  }
  if (placedMissing.length === 0 && renamed.length === 0 && moved.length === 0) return
  const repos = getRepositories()
  for (const node of placedMissing) await repos.files.put(node)
  for (const node of renamed) await repos.files.put(node)
  for (const node of moved) await repos.files.put(node)
  const next = { ...useVfs.getState().nodes }
  for (const node of placedMissing) next[node.id] = node
  for (const node of renamed) next[node.id] = node
  for (const node of moved) next[node.id] = node
  vfs.load(Object.values(next))
}

export async function hydrateApp(): Promise<void> {
  const repos = getRepositories()
  const session = await repos.session.get()
  const users = await repos.users.getAll()
  const settings = await repos.settings.getSettings()
  const experience = await repos.settings.getExperience()
  const clock = await repos.clock.get()
  const files = await repos.files.getAll()
  const store = useSession.getState()

  if (session?.setupComplete && users[0] && settings && experience && clock && files.length > 0) {
    store.setUser(isUploadedAvatar(users[0].avatar) ? users[0] : { ...users[0], avatar: AVATARS[0].src })
    store.setSettings({
      ...DEFAULT_SETTINGS,
      ...(isUploadedWallpaper(settings.wallpaperId) ? settings : { ...settings, wallpaperId: 'dunas' }),
      wallpaperCustom: settings.wallpaperCustom ?? '',
      wallpaperFit: settings.wallpaperFit ?? 'stretch',
      desktopColor: settings.desktopColor ?? '#3a6ea5',
      hiddenDesktopIds: settings.hiddenDesktopIds ?? [],
      windowStyle: settings.windowStyle ?? 'xp',
      fontSize: settings.fontSize ?? 'normal',
      taskbarLocked: settings.taskbarLocked ?? false,
      taskbarAutoHide: settings.taskbarAutoHide ?? false,
      taskbarAlwaysOnTop: settings.taskbarAlwaysOnTop ?? true,
      taskbarGroupButtons: settings.taskbarGroupButtons ?? true,
      taskbarShowQuickLaunch: settings.taskbarShowQuickLaunch ?? true,
      taskbarShowClock: settings.taskbarShowClock ?? true,
      taskbarHideInactiveIcons: settings.taskbarHideInactiveIcons ?? true,
      showLanguageBar: settings.showLanguageBar ?? false,
    })
    store.setExperience({
      ...DEFAULT_EXPERIENCE,
      ...experience,
      allowModernWeb: experience.allowModernWeb ?? false,
      browserModel: experience.browserModel ?? 'auto',
      showBrowserBar: experience.showBrowserBar ?? false,
      quickLaunchItems: experience.quickLaunchItems?.length ? experience.quickLaunchItems : ['browser', 'outlook', 'show-desktop'],
      quickLaunchWidth: fitQuickLaunchWidth(
        experience.quickLaunchWidth ?? 96,
        (experience.quickLaunchItems?.length ? experience.quickLaunchItems : ['browser', 'outlook', 'show-desktop']).length,
      ),
    })
    useClock.getState().setSnapshot(clock)
    useVfs.getState().load(files)
    await migrateDesktopShortcuts()
    await retireNamedGames()
    await useWorld.getState().load(users[0].id, useClock.getState().currentDateString())
    await useBrowserLibrary.getState().load()
    await useWineCatalog.getState().load()
    useSession.setState({ setupComplete: true, power: 'booting' })
  } else {
    useSession.setState({ setupComplete: false, power: 'off' })
  }
  store.setHydrated(true)
}

export async function persistApp(): Promise<void> {
  const repos = getRepositories()
  const session = useSession.getState()
  if (!session.setupComplete) return
  await repos.users.save(session.user)
  await repos.settings.saveSettings(session.settings)
  await repos.settings.saveExperience(session.experience)
  await repos.clock.save(persistableClock())
  await repos.session.save(session.sessionFlags())
  await useVfs.getState().persist()
  await useWorld.getState().persist()
}

export async function seedAfterSetup(historicalDate: string): Promise<void> {
  const seed = createSeedFilesystem(historicalDate)
  const repos = getRepositories()
  await repos.files.saveAll(seed.nodes)
  for (const blob of seed.blobs) await repos.blobs.put(blob)
  useVfs.getState().load(seed.nodes)
  const userId = useSession.getState().user.id
  await (await getDb()).delete('kv', 'universe')
  await useWorld.getState().load(userId, historicalDate)
}

export async function exportBackup(): Promise<BackupPayload> {
  const repos = getRepositories()
  const session = useSession.getState()
  return {
    version: 1,
    exportedAt: Date.now(),
    users: [session.user],
    experience: session.experience,
    settings: session.settings,
    clock: persistableClock(),
    files: Object.values(useVfs.getState().nodes),
    blobs: await repos.blobs.getAll(),
    scores: await repos.scores.getAll(),
    session: session.sessionFlags(),
  }
}

export async function importBackup(payload: BackupPayload): Promise<void> {
  if (payload.version !== 1) throw new Error('Backup inválido')
  const repos = getRepositories()
  await repos.clearAll()
  for (const user of payload.users) await repos.users.save(user)
  await repos.settings.saveSettings(payload.settings)
  await repos.settings.saveExperience(payload.experience)
  await repos.clock.save(payload.clock)
  await repos.session.save({ ...payload.session, setupComplete: true, power: 'desktop' })
  await repos.files.saveAll(payload.files)
  for (const blob of payload.blobs) await repos.blobs.put(blob)
  for (const score of payload.scores) await repos.scores.save(score)
  await hydrateApp()
  useSession.setState({ power: 'booting', setupComplete: true })
}

export async function wipeAccount(): Promise<void> {
  await getRepositories().clearAll()
  window.location.reload()
}

let persistTimer: number | null = null

export function schedulePersist(): void {
  if (persistTimer) window.clearTimeout(persistTimer)
  persistTimer = window.setTimeout(() => {
    void persistApp()
  }, 250)
}
