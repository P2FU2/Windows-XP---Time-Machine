import { useEffect, useMemo, useRef, useState } from 'react'
import { launchApp } from '../../apps/launch'
import { AppIcon, fileIconId, StartEmblem, TrayGlyph, type IconId } from '../../apps/icons'
import { getApp, installedApps } from '../../apps/registry'
import { HistoricalEngine } from '../historical/engine'
import { persistApp } from '../../data/persist'
import { formatClock, formatDate } from '../../shared/format'
import { t } from '../../shared/i18n'
import { ROOT_IDS } from '../../shared/ids'
import { hostClockDate } from '../clock/host'
import { useClock } from '../clock/store'
import { useNotify } from '../notifications/store'
import { useSession } from '../session/store'
import { useVfs } from '../vfs/store'
import { openVfsFile } from '../vfs/openFile'
import { useWindows } from '../window-manager/store'
import { XpStartMenu } from './XpStartMenu'
import { LanguageBar } from './LanguageBar'
import { SecurityBalloon } from './SecurityBalloon'
import { readSecuritySnapshot, securityIssue, securityLevel, securityTrayIcon } from '../security/alerts'
import type { AppId, VfsNode } from '../../shared/types'
import { sounds } from '../../shared/audio'
import { localizedTitle, uiPair } from '../../shared/ui'
import { killWinePid, wineProcesses } from '../../wine/engine'
import {
  QUICK_LAUNCH_DEFAULT_ITEMS,
  QUICK_LAUNCH_DEFAULT_WIDTH,
  addQuickLaunchItems,
  fitQuickLaunchWidth,
  quickLaunchVisibleCount,
  quickLaunchWidthForItems,
} from './quickLaunch'

function quickLaunchNodeIcon(node?: VfsNode): IconId {
  if (!node) return 'file'
  if (node.id === 'desk-computer' || (node.appId === 'explorer' && node.targetId === ROOT_IDS.computer && node.id !== 'desk-network')) return 'computer'
  if (node.id === 'desk-network') return 'network'
  if (node.id === 'desk-docs' || node.targetId === ROOT_IDS.documents) return 'documents'
  if (node.id === 'desk-recycle' || node.appId === 'recycle') return 'recycle'
  if (node.content === 'emu:reactos' || node.id === 'desk-reactos' || node.id === 'game-reactos') return 'computer'
  if (node.kind === 'folder') return 'folder'
  return fileIconId(node)
}

export function Taskbar() {
  const session = useSession()
  const clock = useClock()
  const windows = useWindows((s) => s.windows)
  const restore = useWindows((s) => s.restore)
  const minimize = useWindows((s) => s.minimize)
  const focused = useWindows((s) => s.focused)
  const notify = useNotify()
  const search = useVfs((s) => s.search)
  const nodes = useVfs((s) => s.nodes)
  const blobUrl = useVfs((s) => s.blobUrl)
  const [iconUrls, setIconUrls] = useState<Record<string, string>>({})
  const [query, setQuery] = useState('')
  const [runOpen, setRunOpen] = useState(false)
  const [runValue, setRunValue] = useState('')
  const [shutdownOpen, setShutdownOpen] = useState(false)
  const [qlMenu, setQlMenu] = useState<{ x: number; item?: string; overflow?: boolean } | null>(null)
  const [barMenu, setBarMenu] = useState<{ x: number; y: number; kind: 'bar' | 'start' | 'task'; windowId?: string } | null>(null)
  const [toolSub, setToolSub] = useState(false)
  const [taskMgr, setTaskMgr] = useState(false)
  const [groupMenu, setGroupMenu] = useState<{ appId: string; x: number } | null>(null)
  const [notifyOpenIcons, setNotifyOpenIcons] = useState(false)
  const [barHidden, setBarHidden] = useState(false)
  const [securityTick, setSecurityTick] = useState(0)
  const [securityBalloon, setSecurityBalloon] = useState(false)
  const shieldRef = useRef<HTMLButtonElement>(null)
  const qlDrag = useRef<{ startX: number; startWidth: number } | null>(null)
  const language = session.settings.language
  const os = session.settings.os
  const hostDate = hostClockDate(clock.nowMs)
  const results = useMemo(() => (query ? search(query).slice(0, 8) : []), [query, search])
  const unread = notify.items.filter((item) => !item.read).length
  const security = useMemo(() => readSecuritySnapshot(), [securityTick])
  const securityState = securityLevel(security)
  const securityAlert = securityIssue(security)
  const apps = installedApps().filter((app) => HistoricalEngine.isAvailable(app.id, clock.currentDateString(), session.experience.historicalFidelity))
  const quickLaunchItems = session.experience.quickLaunchItems?.length ? session.experience.quickLaunchItems : QUICK_LAUNCH_DEFAULT_ITEMS
  const quickLaunchWidth = fitQuickLaunchWidth(session.experience.quickLaunchWidth ?? QUICK_LAUNCH_DEFAULT_WIDTH, quickLaunchItems.length)
  const visibleQuickLaunch = quickLaunchVisibleCount(quickLaunchWidth, quickLaunchItems.length)
  const shownQuickLaunch = quickLaunchItems.slice(0, visibleQuickLaunch)
  const hiddenQuickLaunch = quickLaunchItems.slice(visibleQuickLaunch)
  const pt = language === 'pt'
  const locked = session.settings.taskbarLocked ?? false
  const autoHide = session.settings.taskbarAutoHide ?? false
  const alwaysOnTop = session.settings.taskbarAlwaysOnTop ?? true
  const groupButtons = session.settings.taskbarGroupButtons ?? true
  const showQuickLaunch = session.settings.taskbarShowQuickLaunch ?? true
  const showClock = session.settings.taskbarShowClock ?? true
  const hideInactive = session.settings.taskbarHideInactiveIcons ?? true
  const groupedWindows = useMemo(() => {
    if (!groupButtons) return windows.map((win) => ({ key: win.id, wins: [win] }))
    const groups: { key: string; wins: typeof windows }[] = []
    for (const win of windows) {
      const existing = groups.find((group) => group.wins[0]?.appId === win.appId)
      if (existing) existing.wins.push(win)
      else groups.push({ key: win.appId, wins: [win] })
    }
    return groups
  }, [groupButtons, windows])

  const saveQuickLaunch = (patch: { quickLaunchWidth?: number; quickLaunchItems?: string[] }) => {
    session.patchExperience(patch)
    void persistApp()
  }

  const pinQuickLaunch = (ids: string[]) => {
    const next = addQuickLaunchItems(quickLaunchItems, ids)
    saveQuickLaunch({
      quickLaunchItems: next,
      quickLaunchWidth: Math.max(quickLaunchWidth, quickLaunchWidthForItems(next.length)),
    })
  }

  const desktopPins = Object.values(nodes).filter((node) => {
    if (node.parentId !== ROOT_IDS.desktop || node.deleted || quickLaunchItems.includes(node.id)) return false
    if (node.appId && quickLaunchItems.includes(node.appId)) return false
    return true
  })
  const pinnedDesktopApps = new Set(desktopPins.map((node) => node.appId).filter(Boolean))

  const quickLaunchLabel = (id: string) => {
    if (id === 'show-desktop') return uiPair(language, "Mostrar área de trabalho", "Show desktop")
    const app = getApp(id as AppId)
    if (app) return t(language, app.nameKey)
    return nodes[id] ? localizedTitle(language, nodes[id].name) : id
  }

  const openDesktopNode = (node: VfsNode) => {
    if (node.kind === 'shortcut') {
      if (node.targetId) {
        const target = nodes[node.targetId]
        if (target && !target.deleted) {
          if (target.id === node.id) return
          openDesktopNode(target)
          return
        }
        if (node.appId === 'explorer') {
          launchApp('explorer', { folderId: node.targetId })
          return
        }
      }
      if (node.content.startsWith('emu:')) {
        launchApp('emu-player', { gameId: node.content.slice(4), title: node.name })
        return
      }
      if (node.appId) launchApp(node.appId)
      return
    }
    if (node.kind === 'folder') {
      launchApp('explorer', { folderId: node.id })
      return
    }
    void openVfsFile(node, useClock.getState().currentDateString())
  }

  const openQuickLaunchItem = (id: string) => {
    if (id === 'show-desktop') useWindows.getState().minimizeAll()
    else if (getApp(id as AppId)) launchApp(id as AppId)
    else if (nodes[id] && !nodes[id].deleted) openDesktopNode(nodes[id])
    setQlMenu(null)
  }

  const quickLaunchIcon = (id: string) => {
    if (id === 'show-desktop') return <span aria-hidden="true" />
    if (getApp(id as AppId)) return <AppIcon id={id as AppId} size={16} />
    const node = nodes[id]
    if (node?.iconBlobId) {
      const src = iconUrls[node.iconBlobId]
      if (src) return <img className="app-icon" src={src} width={16} height={16} alt="" draggable={false} />
    }
    return <AppIcon id={quickLaunchNodeIcon(node)} size={16} />
  }

  useEffect(() => {
    let cancelled = false
    const ids = Object.values(nodes).filter((node) => node.iconBlobId).map((node) => node.iconBlobId!)
    void Promise.all(ids.map(async (id) => [id, await blobUrl(id)] as const)).then((pairs) => {
      if (cancelled) return
      const next: Record<string, string> = {}
      for (const [id, url] of pairs) if (url) next[id] = url
      setIconUrls(next)
    })
    return () => {
      cancelled = true
    }
  }, [blobUrl, nodes])

  useEffect(() => {
    if (!qlMenu && !barMenu && !groupMenu) return
    const close = () => {
      setQlMenu(null)
      setBarMenu(null)
      setToolSub(false)
      setGroupMenu(null)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [qlMenu, barMenu, groupMenu])

  useEffect(() => {
    if (!autoHide) {
      setBarHidden(false)
      return
    }
    const onMove = (event: PointerEvent) => {
      setBarHidden(event.clientY < window.innerHeight - 4)
    }
    setBarHidden(true)
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [autoHide])

  useEffect(() => {
    document.documentElement.classList.toggle('taskbar-autohide', autoHide)
    document.documentElement.classList.toggle('taskbar-behind', !alwaysOnTop)
    return () => {
      document.documentElement.classList.remove('taskbar-autohide', 'taskbar-behind')
    }
  }, [autoHide, alwaysOnTop])

  useEffect(() => {
    const refresh = () => setSecurityTick((value) => value + 1)
    window.addEventListener('itm-security', refresh)
    return () => window.removeEventListener('itm-security', refresh)
  }, [])

  useEffect(() => {
    if (!securityAlert) {
      setSecurityBalloon(false)
      return
    }
    const timer = window.setTimeout(() => setSecurityBalloon(true), 1600)
    return () => window.clearTimeout(timer)
  }, [securityAlert])

  const power = (next: 'shutting-down' | 'restarting' | 'sleeping' | 'locked' | 'login') => {
    void persistApp()
    session.setPower(next)
  }

  const openApp = (id: Parameters<typeof launchApp>[0]) => {
    launchApp(id)
    session.setStartMenuOpen(false)
  }

  const runCommand = () => {
    const value = runValue.trim().toLowerCase()
    const aliases: Record<string, AppId> = {
      explorer: 'explorer',
      notepad: 'notepad',
      calc: 'calculator',
      calculator: 'calculator',
      cmd: 'prompt',
      prompt: 'prompt',
      mspaint: 'paint',
      paint: 'paint',
      control: 'control-panel',
      'desk.cpl': 'display',
      display: 'display',
      iexplore: 'browser',
      navegador: 'browser',
      'navegador-atual': 'live-browser',
      live: 'live-browser',
      icq: 'icq',
      outlook: 'outlook',
      msimn: 'outlook',
      mirc: 'mirc',
      redator: 'redator',
      planilha: 'planilha',
      apresentacao: 'apresentacao',
      caderno: 'caderno',
      tabelas: 'tabelas',
      biblioteca: 'emu-library',
      jogos: 'emu-library',
      emulador: 'emu-library',
      msn: 'messenger',
      elo: 'messenger',
      bearshare: 'music',
      partilha: 'music',
      search: 'explorer',
      freecell: 'freecell',
      hearts: 'hearts',
      mshearts: 'hearts',
      copas: 'hearts',
      spider: 'spider',
      pinball: 'pinball',
      winmine: 'minesweeper',
      sol: 'solitaire',
    }
    const appId = aliases[value]
    if (appId === 'explorer' && value === 'search') launchApp('explorer', { folderId: ROOT_IDS.computer, search: '1' })
    else if (appId) launchApp(appId)
    else if (value) launchApp('explorer', { folderId: ROOT_IDS.computer })
    setRunOpen(false)
    setRunValue('')
  }

  return (
    <footer
      className={`taskbar os-${os} ${autoHide ? 'auto-hide' : ''} ${barHidden ? 'is-hidden' : ''} ${alwaysOnTop ? '' : 'behind'}`}
      onMouseEnter={() => autoHide && setBarHidden(false)}
      onContextMenu={(event) => {
        event.preventDefault()
        sounds.menuPopup()
        setQlMenu(null)
        setBarMenu({ x: event.clientX, y: event.clientY, kind: 'bar' })
      }}
    >
      <button
        type="button"
        className="start-btn"
        onClick={() => { sounds.startMenu(); session.setStartMenuOpen(!session.startMenuOpen) }}
        onContextMenu={(event) => {
          event.preventDefault()
          event.stopPropagation()
          sounds.menuPopup()
          setBarMenu({ x: event.clientX, y: event.clientY, kind: 'start' })
        }}
      >
        <StartEmblem />
        {os === 'retro-xp' ? t(language, 'start') : ''}
      </button>
      {os === 'retro-xp' && showQuickLaunch && (
        <div
          className={`quick-launch ${locked ? 'locked' : ''}`}
          style={{ width: quickLaunchWidth }}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
            sounds.menuPopup()
            setBarMenu(null)
            setQlMenu({ x: event.clientX })
          }}
        >
          {!locked && <span className="ql-grip" aria-hidden="true" />}
          {shownQuickLaunch.map((id) => (
            <button
              key={id}
              type="button"
              className={id === 'show-desktop' ? 'show-desktop' : undefined}
              title={quickLaunchLabel(id)}
              onClick={() => openQuickLaunchItem(id)}
              onContextMenu={(event) => {
                event.preventDefault()
                event.stopPropagation()
                sounds.menuPopup()
                setQlMenu({ x: event.clientX, item: id })
              }}
            >
              {quickLaunchIcon(id)}
            </button>
          ))}
          {hiddenQuickLaunch.length > 0 && (
            <button
              type="button"
              className="ql-overflow"
              title={uiPair(language, "Mais ícones", "More icons")}
              onClick={(event) => {
                event.stopPropagation()
                setQlMenu({ x: event.clientX, overflow: true })
              }}
            >
              »
            </button>
          )}
          {!locked && (
            <button
              type="button"
              className="ql-grip ql-grip-resize"
              aria-label={uiPair(language, "Redimensionar inicialização rápida", "Resize Quick Launch")}
              title={uiPair(language, "Arraste para mudar a largura", "Drag to change the width")}
              onContextMenu={(event) => {
                event.preventDefault()
                event.stopPropagation()
                sounds.menuPopup()
                setQlMenu({ x: event.clientX })
              }}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.preventDefault()
                event.stopPropagation()
                try {
                  event.currentTarget.setPointerCapture(event.pointerId)
                } catch {
                  /* captura pode falhar em eventos sintéticos */
                }
                qlDrag.current = { startX: event.clientX, startWidth: quickLaunchWidth }
                const move = (moveEvent: PointerEvent) => {
                  if (!qlDrag.current) return
                  session.patchExperience({
                    quickLaunchWidth: fitQuickLaunchWidth(
                      qlDrag.current.startWidth + moveEvent.clientX - qlDrag.current.startX,
                      quickLaunchItems.length,
                    ),
                  })
                }
                const up = () => {
                  window.removeEventListener('pointermove', move)
                  window.removeEventListener('pointerup', up)
                  if (!qlDrag.current) return
                  qlDrag.current = null
                  void persistApp()
                }
                window.addEventListener('pointermove', move)
                window.addEventListener('pointerup', up)
              }}
            />
          )}
        </div>
      )}
      <div className="task-windows">
        {groupedWindows.map((group) => {
          const win = group.wins.find((item) => item.id === focused()?.id) ?? group.wins[0]
          const active = group.wins.some((item) => focused()?.id === item.id && !item.minimized)
          return (
            <button
              key={group.key}
              type="button"
              title={group.wins.length > 1 ? `${localizedTitle(language, win.title)} (${group.wins.length})` : localizedTitle(language, win.title)}
              className={active ? 'active' : ''}
              onClick={() => {
                if (group.wins.length > 1) {
                  setGroupMenu({ appId: win.appId, x: 0 })
                  return
                }
                if (win.minimized || focused()?.id !== win.id) restore(win.id)
                else minimize(win.id)
              }}
              onContextMenu={(event) => {
                event.preventDefault()
                event.stopPropagation()
                sounds.menuPopup()
                setBarMenu({ x: event.clientX, y: event.clientY, kind: 'task', windowId: win.id })
              }}
            >
              <AppIcon id={(win.icon || win.appId) as IconId} size={16} />
              <span>{group.wins.length > 1 ? `${localizedTitle(language, win.title)} (${group.wins.length})` : localizedTitle(language, win.title)}</span>
            </button>
          )
        })}
      </div>
      <div className="taskbar-end">
        <LanguageBar />
        <div className="tray">
        {hideInactive && !notifyOpenIcons && (
          <button type="button" className="tray-chevron" title={uiPair(language, "Mostrar ícones ocultos", "Show hidden icons")} onClick={() => setNotifyOpenIcons(true)}>
            ‹
          </button>
        )}
        {(!hideInactive || notifyOpenIcons || unread > 0) && (
          <button type="button" onClick={() => session.setNotifyOpen(!session.notifyOpen)} title={t(language, 'notifications')}>
            {unread ? `(${unread})` : <TrayGlyph kind="notify" />}
          </button>
        )}
        {(!hideInactive || notifyOpenIcons) && (
          <button type="button" title={session.experience.internetSpeed}>
            <TrayGlyph kind="network" />
          </button>
        )}
        <button type="button" onClick={() => session.setVolumeOpen(!session.volumeOpen)} title={t(language, 'volume')}>
          <TrayGlyph kind="volume" />
        </button>
        <button
          ref={shieldRef}
          type="button"
          title={language === 'es' ? 'Centro de seguridad' : language === 'en' ? 'Security Center' : 'Central de Segurança'}
          onClick={() => {
            setSecurityBalloon(false)
            launchApp('security-center')
          }}
        >
          <img src={securityTrayIcon(securityState)} width={16} height={16} alt="" />
        </button>
        {showClock && (
          <button
            type="button"
            onClick={() => {
              session.setCalendarOpen(!session.calendarOpen)
              clock.tick()
            }}
            onDoubleClick={() => {
              session.setCalendarOpen(false)
              launchApp('datetime')
            }}
          >
            {formatClock(hostDate, language)}
          </button>
        )}
        </div>
      </div>
      {os === 'retro-7' && (
        <button
          type="button"
          className="peek"
          title="Mostrar área de trabalho"
          onClick={() => useWindows.getState().minimizeAll()}
        />
      )}
      {session.startMenuOpen && os === 'retro-xp' && (
        <XpStartMenu onRun={() => setRunOpen(true)} onShutdown={() => setShutdownOpen(true)} />
      )}
      {barMenu && (
        <div
          className="context-menu taskbar-menu"
          style={{ left: Math.max(8, Math.min(barMenu.x, window.innerWidth - 240)), bottom: 32 }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {barMenu.kind === 'start' ? (
            <>
              <button type="button" onClick={() => { launchApp('explorer', { folderId: ROOT_IDS.computer }); setBarMenu(null) }}>
                {uiPair(language, "Abrir", "Open")}
              </button>
              <button type="button" onClick={() => { launchApp('explorer', { folderId: ROOT_IDS.computer }); setBarMenu(null) }}>
                {uiPair(language, "Explorar", "Explore")}
              </button>
              <button type="button" onClick={() => { launchApp('explorer', { folderId: ROOT_IDS.computer, search: '1' }); setBarMenu(null) }}>
                {uiPair(language, "Pesquisar...", "Search...")}
              </button>
              <hr />
              <button type="button" onClick={() => { launchApp('taskbar', { tab: 'start' }); setBarMenu(null) }}>
                {uiPair(language, "Propriedades", "Properties")}
              </button>
            </>
          ) : barMenu.kind === 'task' && barMenu.windowId ? (
            <>
              <button type="button" onClick={() => { restore(barMenu.windowId!); setBarMenu(null) }}>{uiPair(language, "Restaurar", "Restore")}</button>
              <button type="button" disabled>{uiPair(language, "Mover", "Move")}</button>
              <button type="button" disabled>{uiPair(language, "Tamanho", "Size")}</button>
              <button type="button" onClick={() => { minimize(barMenu.windowId!); setBarMenu(null) }}>{uiPair(language, "Minimizar", "Minimize")}</button>
              <button
                type="button"
                onClick={() => {
                  useWindows.getState().toggleMax(barMenu.windowId!, { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight - 30 })
                  setBarMenu(null)
                }}
              >
                {uiPair(language, "Maximizar", "Maximize")}
              </button>
              <hr />
              <button type="button" onClick={() => { useWindows.getState().close(barMenu.windowId!); setBarMenu(null) }}>{uiPair(language, "Fechar", "Close")}</button>
            </>
          ) : (
            <>
              <div className="menu-sub" onMouseEnter={() => setToolSub(true)} onMouseLeave={() => setToolSub(false)}>
                <button type="button">
                  {uiPair(language, "Barras de ferramentas", "Toolbars")}
                  <span>▸</span>
                </button>
                {toolSub && (
                  <div className="context-menu submenu">
                    <button
                      type="button"
                      onClick={() => {
                        session.patchSettings({ taskbarShowQuickLaunch: !showQuickLaunch })
                        void persistApp()
                        setBarMenu(null)
                      }}
                    >
                      {showQuickLaunch ? '✓ ' : ''}
                      {uiPair(language, "Inicialização rápida", "Quick Launch")}
                    </button>
                    <button type="button" onClick={() => { launchApp('explorer', { folderId: ROOT_IDS.desktop }); setBarMenu(null) }}>
                      {uiPair(language, "Área de trabalho", "Desktop")}
                    </button>
                  </div>
                )}
              </div>
              <hr />
              <button
                type="button"
                onClick={() => {
                  useWindows.getState().cascade({ width: window.innerWidth, height: window.innerHeight - 30 })
                  setBarMenu(null)
                }}
              >
                {uiPair(language, "Janelas em cascata", "Cascade Windows")}
              </button>
              <button
                type="button"
                onClick={() => {
                  useWindows.getState().tile({ width: window.innerWidth, height: window.innerHeight - 30 }, 'horizontal')
                  setBarMenu(null)
                }}
              >
                {uiPair(language, "Janelas lado a lado horizontalmente", "Tile Windows Horizontally")}
              </button>
              <button
                type="button"
                onClick={() => {
                  useWindows.getState().tile({ width: window.innerWidth, height: window.innerHeight - 30 }, 'vertical')
                  setBarMenu(null)
                }}
              >
                {uiPair(language, "Janelas lado a lado verticalmente", "Tile Windows Vertically")}
              </button>
              <button type="button" onClick={() => { useWindows.getState().minimizeAll(); setBarMenu(null) }}>
                {uiPair(language, "Mostrar área de trabalho", "Show the Desktop")}
              </button>
              <hr />
              <button type="button" onClick={() => { setTaskMgr(true); setBarMenu(null) }}>
                {uiPair(language, "Gerenciador de tarefas", "Task Manager")}
              </button>
              <button
                type="button"
                onClick={() => {
                  session.patchSettings({ taskbarLocked: !locked })
                  void persistApp()
                  setBarMenu(null)
                }}
              >
                {locked ? '✓ ' : ''}
                {uiPair(language, "Bloquear a barra de tarefas", "Lock the Taskbar")}
              </button>
              <hr />
              <button type="button" onClick={() => { launchApp('taskbar'); setBarMenu(null) }}>
                {uiPair(language, "Propriedades", "Properties")}
              </button>
            </>
          )}
        </div>
      )}
      {groupMenu && (
        <div className="context-menu taskbar-menu" style={{ left: 180, bottom: 32 }} onPointerDown={(event) => event.stopPropagation()}>
          {windows
            .filter((win) => win.appId === groupMenu.appId)
            .map((win) => (
              <button
                key={win.id}
                type="button"
                onClick={() => {
                  restore(win.id)
                  setGroupMenu(null)
                }}
              >
                {localizedTitle(language, win.title)}
              </button>
            ))}
        </div>
      )}
      {taskMgr && (
        <div className={`dialog xp-dialog taskmgr-dialog ${os === 'retro-xp' ? 'window' : ''}`}>
          {os === 'retro-xp' ? (
            <div className="title-bar">
              <div className="title-bar-text">{uiPair(language, "Gerenciador de tarefas do Windows", "Windows Task Manager")}</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" title="Fechar" onClick={() => setTaskMgr(false)} />
              </div>
            </div>
          ) : (
            <strong>{uiPair(language, "Gerenciador de tarefas", "Task Manager")}</strong>
          )}
          <div className={os === 'retro-xp' ? 'window-body' : undefined}>
            <div className="taskmgr-list">
              {windows.length === 0 && <p>{uiPair(language, "Nenhuma tarefa em execução.", "No tasks are running.")}</p>}
              {windows.map((win) => (
                <div key={win.id} className="taskmgr-row">
                  <span>{localizedTitle(language, win.title)}</span>
                  <button type="button" onClick={() => useWindows.getState().close(win.id)}>
                    {uiPair(language, "Finalizar tarefa", "End Task")}
                  </button>
                </div>
              ))}
              {wineProcesses().map((proc) => (
                <div key={`wine-${proc.pid ?? proc.name}`} className="taskmgr-row">
                  <span>
                    {proc.name} {proc.pid != null ? `(pid ${proc.pid})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (proc.pid != null) void killWinePid(proc.pid)
                      else {
                        const win = windows.find((item) => item.appId === 'wine' && item.payload.guestId)
                        if (win) useWindows.getState().close(win.id)
                      }
                    }}
                  >
                    {uiPair(language, "Finalizar tarefa", "End Task")}
                  </button>
                </div>
              ))}
            </div>
            <div className="dialog-actions">
              <button type="button" onClick={() => setTaskMgr(false)}>
                {uiPair(language, "Fechar", "Close")}
              </button>
            </div>
          </div>
        </div>
      )}
      {qlMenu && os === 'retro-xp' && (
        <div className="context-menu ql-menu" style={{ left: Math.max(8, qlMenu.x - 8), bottom: 32 }} onPointerDown={(event) => event.stopPropagation()}>
          {qlMenu.overflow &&
            hiddenQuickLaunch.map((id) => (
              <button key={id} type="button" onClick={() => openQuickLaunchItem(id)}>
                {quickLaunchLabel(id)}
              </button>
            ))}
          {qlMenu.item && (
            <button
              type="button"
              onClick={() => {
                saveQuickLaunch({ quickLaunchItems: quickLaunchItems.filter((id) => id !== qlMenu.item) })
                setQlMenu(null)
              }}
            >
              {uiPair(language, "Remover da inicialização rápida", "Remove from Quick Launch")}
            </button>
          )}
          {!qlMenu.overflow && (
            <>
              {desktopPins.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    pinQuickLaunch([node.id])
                    setQlMenu(null)
                  }}
                >
                  {pt ? `Adicionar ${node.name}` : `Add ${node.name}`}
                </button>
              ))}
              {apps
                .filter((app) => !quickLaunchItems.includes(app.id) && !pinnedDesktopApps.has(app.id))
                .map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      pinQuickLaunch([app.id])
                      setQlMenu(null)
                    }}
                  >
                    {pt ? `Adicionar ${t(language, app.nameKey)}` : `Add ${t(language, app.nameKey)}`}
                  </button>
                ))}
              {!quickLaunchItems.includes('show-desktop') && (
                <button
                  type="button"
                  onClick={() => {
                    pinQuickLaunch(['show-desktop'])
                    setQlMenu(null)
                  }}
                >
                  {uiPair(language, "Adicionar Mostrar área de trabalho", "Add Show desktop")}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {runOpen && (
        <div className={`dialog xp-dialog run-dialog ${os === 'retro-xp' ? 'window' : ''}`}>
          {os === 'retro-xp' ? (
            <div className="title-bar">
              <div className="title-bar-text">Executar</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" title="Fechar" onClick={() => setRunOpen(false)} />
              </div>
            </div>
          ) : (
            <strong>Executar</strong>
          )}
          <div className={os === 'retro-xp' ? 'window-body' : undefined}>
            <p>Digite o nome do programa, pasta ou documento.</p>
            <label>
              Abrir:
              <input value={runValue} onChange={(e) => setRunValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runCommand()} />
            </label>
            <div className="dialog-actions">
              <button type="button" onClick={runCommand}>OK</button>
              <button type="button" onClick={() => setRunOpen(false)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
      {shutdownOpen && (
        <div className={`dialog xp-dialog shutdown-dialog ${os === 'retro-xp' ? 'window' : ''}`}>
          {os === 'retro-xp' ? (
            <div className="title-bar">
              <div className="title-bar-text">Desligar o computador</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" title="Fechar" onClick={() => setShutdownOpen(false)} />
              </div>
            </div>
          ) : (
            <strong>Desligar o computador</strong>
          )}
          <div className={os === 'retro-xp' ? 'window-body' : undefined}>
            <div className="shutdown-actions">
              <button type="button" onClick={() => { setShutdownOpen(false); power('sleeping') }}>Em espera</button>
              <button type="button" onClick={() => { setShutdownOpen(false); power('shutting-down') }}>Desativar</button>
              <button type="button" onClick={() => { setShutdownOpen(false); power('restarting') }}>Reiniciar</button>
            </div>
            <button type="button" onClick={() => setShutdownOpen(false)}>Cancelar</button>
          </div>
        </div>
      )}
      {session.startMenuOpen && os === 'retro-7' && (
        <div className="start-menu seven">
          <div className="start-user">
            <img src={session.user.avatar} alt="" />
            <strong>{session.user.nickname || session.user.name}</strong>
          </div>
          {apps.map((app) => (
            <button key={app.id} type="button" onClick={() => openApp(app.id)}>
              <AppIcon id={app.id} size={20} />
              {t(language, app.nameKey)}
            </button>
          ))}
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisar programas e arquivos" />
          {results.map((item) => (
            <button key={item.id} type="button" onClick={() => item.kind === 'folder' ? launchApp('explorer', { folderId: item.id }) : void openVfsFile(item, useClock.getState().currentDateString())}>
              {localizedTitle(language, item.name)}
            </button>
          ))}
          <div className="start-power">
            <button type="button" onClick={() => power('locked')}>{t(language, 'lock')}</button>
            <button type="button" onClick={() => power('sleeping')}>{t(language, 'sleep')}</button>
            <button type="button" onClick={() => power('restarting')}>{t(language, 'restart')}</button>
            <button type="button" onClick={() => power('shutting-down')}>{t(language, 'shutdown')}</button>
          </div>
        </div>
      )}
      {session.calendarOpen && (
        <div className="calendar-pop">
          <strong>{formatDate(hostDate, language)}</strong>
          <p>{hostDate.toLocaleString(language === 'pt' ? 'pt-BR' : language === 'es' ? 'es-ES' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
        </div>
      )}
      {session.volumeOpen && (
        <div className="volume-pop">
          <input type="range" min={0} max={1} step={0.05} value={session.settings.volume} onChange={(e) => session.patchSettings({ volume: Number(e.target.value) })} />
        </div>
      )}
      {session.notifyOpen && (
        <div className="notify-pop">
          <button type="button" onClick={() => notify.markAllRead()}>Marcar como lidas</button>
          {notify.items.length === 0 && <p className="notify-empty">Nenhuma notificação nova.</p>}
          {notify.items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`notify-item ${item.read ? '' : 'unread'}`}
              onClick={() => {
                if (item.title === 'CartaWeb' || item.title === 'Outlook Express') launchApp('outlook')
                else if (item.title === 'Círculo') session.setNotifyOpen(false)
                else launchApp('messenger')
                session.setNotifyOpen(false)
              }}
            >
              <strong>{item.title}</strong>
              <span>{item.body}</span>
            </button>
          ))}
        </div>
      )}
      {securityBalloon && securityAlert && !session.notifyOpen && (
        <SecurityBalloon language={language} anchor={shieldRef.current} onClose={() => setSecurityBalloon(false)} />
      )}
      {notify.items[0] && !notify.items[0].read && !session.notifyOpen && !securityBalloon && (
        <div className="balloon">
          <button type="button" className="balloon-close" aria-label={uiPair(language, 'Fechar', 'Close')} onClick={() => notify.markAllRead()}>
            ×
          </button>
          <strong>{notify.items[0].title}</strong>
          <p>{notify.items[0].body}</p>
        </div>
      )}
    </footer>
  )
}
