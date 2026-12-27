import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { launchApp } from '../../apps/launch'
import { AppIcon, fileIconId, ShortcutOverlay, showsShortcutOverlay, type IconId } from '../../apps/icons'
import { installedApps } from '../../apps/registry'
import { HistoricalEngine } from '../historical/engine'
import { ROOT_IDS } from '../../shared/ids'
import { t } from '../../shared/i18n'
import type { AppId, VfsNode } from '../../shared/types'
import { wallpaperStyle } from '../../data/seed/wallpapers'
import { useClock } from '../clock/store'
import { useSession } from '../session/store'
import { folderSize, kindLabel, pathOf } from '../vfs/ops'
import { useVfs } from '../vfs/store'
import { WindowLayer, AltTabOverlay } from '../window-manager/WindowLayer'
import { WinePopups } from '../../wine/WinePopups'
import { Taskbar } from '../taskbar/Taskbar'
import { Clippy } from '../clippy/Clippy'
import { sounds } from '../../shared/audio'
import { formatBytes } from '../../shared/format'
import { importDroppedTransfer } from '../vfs/importDrop'
import { openVfsFile } from '../vfs/openFile'
import { clampDesktop, iconRect, rectsOverlap, snapDesktop } from './layout'
import {
  QUICK_LAUNCH_DEFAULT_ITEMS,
  QUICK_LAUNCH_DEFAULT_WIDTH,
  addQuickLaunchItems,
  clampQuickLaunchWidth,
  quickLaunchWidthForItems,
} from '../taskbar/quickLaunch'
import { persistApp } from '../../data/persist'
import { localizedNodeName, uiPair } from '../../shared/ui'


const DRAG_THRESHOLD = 8

function desktopIconId(node: VfsNode): IconId {
  if (node.id === 'desk-computer' || (node.appId === 'explorer' && node.targetId === ROOT_IDS.computer && node.id !== 'desk-network')) return 'computer'
  if (node.id === 'desk-network') return 'network'
  if (node.id === 'desk-docs' || node.targetId === ROOT_IDS.documents) return 'documents'
  if (node.id === 'desk-recycle' || node.appId === 'recycle') return 'recycle'
  if (node.content === 'emu:reactos' || node.id === 'desk-reactos' || node.id === 'game-reactos') return 'computer'
  if (node.kind === 'folder') return 'folder'
  return fileIconId(node)
}

function openFileNode(node: VfsNode): void {
  void openVfsFile(node, useClock.getState().currentDateString())
}

function openDesktopNode(node: VfsNode): void {
  const nodes = useVfs.getState().nodes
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
    if (node.content.startsWith('wine:')) {
      launchApp('wine', { programId: node.content.slice(5), title: node.name })
      return
    }
    if (node.appId) launchApp(node.appId)
    return
  }
  if (node.kind === 'folder') {
    launchApp('explorer', { folderId: node.id })
    return
  }
  openFileNode(node)
}

function canRenameDesktop(node: VfsNode): boolean {
  return node.id !== 'desk-recycle' && node.id !== 'desk-computer' && node.id !== 'desk-docs' && node.id !== 'desk-network'
}

export function Desktop() {
  const session = useSession()
  const nodes = useVfs((s) => s.nodes)
  const placeDesktop = useVfs((s) => s.placeDesktop)
  const arrangeDesktop = useVfs((s) => s.arrangeDesktop)
  const recycle = useVfs((s) => s.recycle)
  const rename = useVfs((s) => s.rename)
  const mkdir = useVfs((s) => s.mkdir)
  const mkfile = useVfs((s) => s.mkfile)
  const paste = useVfs((s) => s.paste)
  const copy = useVfs((s) => s.copy)
  const cut = useVfs((s) => s.cut)
  const mkshortcut = useVfs((s) => s.mkshortcut)
  const move = useVfs((s) => s.move)
  const sendDesktop = useVfs((s) => s.sendDesktop)
  const pinDesktop = useVfs((s) => s.pinDesktop)
  const blobUrl = useVfs((s) => s.blobUrl)
  const setIcon = useVfs((s) => s.setIcon)
  const icons = useMemo(
    () =>
      Object.values(nodes).filter(
        (node) => node.parentId === ROOT_IDS.desktop && !node.deleted && !(session.settings.hiddenDesktopIds ?? []).includes(node.id),
      ),
    [nodes, session.settings.hiddenDesktopIds],
  )
  const [selected, setSelected] = useState<string[]>([])
  const [menu, setMenu] = useState<{ x: number; y: number; id?: string } | null>(null)
  const [band, setBand] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [props, setProps] = useState<VfsNode | null>(null)
  const [picker, setPicker] = useState(false)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [alignGrid, setAlignGrid] = useState(true)
  const [draggingIds, setDraggingIds] = useState<string[]>([])
  const [iconUrls, setIconUrls] = useState<Record<string, string>>({})
  const drag = useRef<{
    ids: string[]
    startX: number
    startY: number
    origins: Record<string, { x: number; y: number }>
    moved: boolean
    pointerId: number
  } | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const desktopRef = useRef<HTMLDivElement>(null)
  const language = session.settings.language
  const date = useClock((s) => s.currentDateString())

  useEffect(() => {
    let cancelled = false
    const ids = icons.filter((icon) => icon.iconBlobId).map((icon) => icon.iconBlobId!) 
    void Promise.all(
      ids.map(async (id) => {
        const url = await blobUrl(id)
        return [id, url] as const
      }),
    ).then((pairs) => {
      if (cancelled) return
      const next: Record<string, string> = {}
      for (const [id, url] of pairs) if (url) next[id] = url
      setIconUrls(next)
    })
    return () => {
      cancelled = true
    }
  }, [blobUrl, icons])
  const resolution = session.settings.virtualResolution
  const scale =
    resolution === 'native'
      ? 1
      : Math.min(window.innerWidth / Number(resolution.split('x')[0]), window.innerHeight / Number(resolution.split('x')[1]))

  const desktopSize = () => ({
    width: desktopRef.current?.clientWidth ?? window.innerWidth,
    height: desktopRef.current?.clientHeight ?? window.innerHeight - 40,
  })

  const localPoint = (clientX: number, clientY: number) => {
    const rect = desktopRef.current?.getBoundingClientRect()
    if (!rect) return { x: clientX, y: clientY }
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale }
  }

  const hitIcon = (x: number, y: number, ignore: string[] = []) => {
    for (let index = icons.length - 1; index >= 0; index -= 1) {
      const icon = icons[index]
      if (!icon || ignore.includes(icon.id)) continue
      const rect = iconRect(icon, index)
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) return icon
    }
    return undefined
  }

  const recycleSelected = (ids: string[]) => {
    for (const id of ids) {
      if (id !== 'desk-recycle') recycle(id)
    }
    setSelected([])
  }

  const renameSelected = (id: string) => {
    const node = nodes[id]
    if (!node || !canRenameDesktop(node)) return
    const name = window.prompt(t(language, 'rename'), node.name)
    if (name) rename(node.id, name)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (useSession.getState().power !== 'desktop') return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if (target?.closest('.os-window, .dialog, .start-menu, .app-prompt')) return
      if (event.key === 'Delete' && selected.length > 0) {
        event.preventDefault()
        recycleSelected(selected)
      }
      if (event.key === 'F2' && selected[0]) {
        event.preventDefault()
        renameSelected(selected[0])
      }
      if (event.key === 'Enter' && selected[0]) {
        const node = nodes[selected[0]]
        if (node) openDesktopNode(node)
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        setSelected(icons.map((icon) => icon.id))
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c' && selected.length > 0) {
        copy(selected.filter((id) => id !== 'desk-recycle'))
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'x' && selected.length > 0) {
        cut(selected.filter((id) => id !== 'desk-recycle' && !nodes[id]?.system))
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
        paste(ROOT_IDS.desktop, useClock.getState().currentDateString())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [copy, cut, icons, nodes, paste, recycle, rename, selected])

  const quickLaunchAt = (clientX: number, clientY: number) => {
    const strip = document.querySelector('.quick-launch')
    if (!(strip instanceof HTMLElement)) return null
    const rect = strip.getBoundingClientRect()
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom ? strip : null
  }

  const finishDrag = (clientX: number, clientY: number) => {
    const current = drag.current
    drag.current = null
    setDropTarget(null)
    setDraggingIds([])
    document.querySelector('.quick-launch')?.classList.remove('drop-target')
    if (!current) return
    const point = localPoint(clientX, clientY)
    const size = desktopSize()
    if (!current.moved) return
    if (quickLaunchAt(clientX, clientY)) {
      const experience = useSession.getState().experience
      const items = addQuickLaunchItems(
        experience.quickLaunchItems?.length ? experience.quickLaunchItems : QUICK_LAUNCH_DEFAULT_ITEMS,
        current.ids.filter((id) => id !== 'desk-recycle'),
      )
      useSession.getState().patchExperience({
        quickLaunchItems: items,
        quickLaunchWidth: clampQuickLaunchWidth(
          Math.max(experience.quickLaunchWidth ?? QUICK_LAUNCH_DEFAULT_WIDTH, quickLaunchWidthForItems(items.length)),
        ),
      })
      for (const id of current.ids) {
        const originPoint = current.origins[id]
        if (originPoint) placeDesktop(id, originPoint.x, originPoint.y)
      }
      void persistApp()
      return
    }
    const target = hitIcon(point.x, point.y, current.ids)
    if (target?.id === 'desk-recycle' || target?.appId === 'recycle') {
      recycleSelected(current.ids)
      return
    }
    if (target && (target.kind === 'folder' || target.targetId)) {
      const folderId = target.kind === 'folder' ? target.id : target.targetId
      if (folderId && nodes[folderId]?.kind === 'folder') {
        for (const id of current.ids) {
          if (id !== folderId && id !== 'desk-recycle') move(id, folderId)
        }
        setSelected([])
        return
      }
    }
    for (const id of current.ids) {
      const originPoint = current.origins[id]
      if (!originPoint) continue
      const next = alignGrid
        ? snapDesktop(originPoint.x + (point.x - current.startX), originPoint.y + (point.y - current.startY), size.width, size.height)
        : clampDesktop(originPoint.x + (point.x - current.startX), originPoint.y + (point.y - current.startY), size.width, size.height)
      placeDesktop(id, next.x, next.y)
    }
  }

  const onDesktopPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current) {
      const point = localPoint(event.clientX, event.clientY)
      const dx = point.x - drag.current.startX
      const dy = point.y - drag.current.startY
      if (!drag.current.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      if (!drag.current.moved) {
        try {
          desktopRef.current?.setPointerCapture(drag.current.pointerId)
        } catch {
          /* captura pode falhar em eventos sintéticos */
        }
      }
      drag.current.moved = true
      setDraggingIds(drag.current.ids)
      const size = desktopSize()
      for (const id of drag.current.ids) {
        const originPoint = drag.current.origins[id]
        if (!originPoint) continue
        const next = clampDesktop(originPoint.x + dx, originPoint.y + dy, size.width, size.height)
        placeDesktop(id, next.x, next.y)
      }
      const hover = hitIcon(point.x, point.y, drag.current.ids)
      setDropTarget(hover && (hover.id === 'desk-recycle' || hover.kind === 'folder' || Boolean(hover.targetId)) ? hover.id : null)
      document.querySelector('.quick-launch')?.classList.toggle('drop-target', Boolean(quickLaunchAt(event.clientX, event.clientY)))
      return
    }
    if (!origin.current) return
    const point = localPoint(event.clientX, event.clientY)
    const start = origin.current
    const box = {
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y),
    }
    setBand(box)
    setSelected(
      icons
        .filter((icon, index) => rectsOverlap(box, iconRect(icon, index)))
        .map((icon) => icon.id),
    )
  }

  const availableApps = installedApps().filter((app) =>
    HistoricalEngine.isAvailable(app.id, date, session.experience.historicalFidelity),
  )

  return (
    <div
      className={`desktop-root os-${session.settings.os} cursor-${session.settings.cursor} ${session.settings.taskbarAutoHide ? 'taskbar-autohide' : ''}`}
      style={{ transform: `scale(${scale})` }}
    >
      <div
        ref={desktopRef}
        className="desktop"
        style={wallpaperStyle(
          session.settings.wallpaperId,
          session.settings.wallpaperCustom ?? '',
          session.settings.wallpaperFit ?? 'stretch',
          session.settings.desktopColor ?? '#3a6ea5',
        )}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          if (event.target !== event.currentTarget) return
          session.setStartMenuOpen(false)
          session.setNotifyOpen(false)
          session.setCalendarOpen(false)
          session.setVolumeOpen(false)
          setMenu(null)
          setPicker(false)
          setProps(null)
          if (!event.ctrlKey) setSelected([])
          const point = localPoint(event.clientX, event.clientY)
          origin.current = point
          try {
            event.currentTarget.setPointerCapture(event.pointerId)
          } catch {
            /* captura pode falhar em eventos sintéticos */
          }
        }}
        onPointerMove={onDesktopPointerMove}
        onPointerUp={(event) => {
          if (drag.current) finishDrag(event.clientX, event.clientY)
          origin.current = null
          setBand(null)
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          sounds.menuPopup()
          const point = localPoint(event.clientX, event.clientY)
          setMenu({ x: point.x, y: point.y })
        }}
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
        }}
        onDrop={(event) => {
          event.preventDefault()
          const historicalDate = useClock.getState().currentDateString()
          const nodeId = event.dataTransfer.getData('application/x-itm-node')
          if (nodeId) {
            const node = nodes[nodeId]
            if (!node) return
            if (node.system || node.parentId === ROOT_IDS.desktop) sendDesktop(nodeId, historicalDate)
            else move(nodeId, ROOT_IDS.desktop)
            return
          }
          void importDroppedTransfer(ROOT_IDS.desktop, event.dataTransfer, historicalDate)
        }}
      >
        {icons.map((icon, index) => {
          const rect = iconRect(icon, index)
          return (
            <button
              key={icon.id}
              type="button"
              data-id={icon.id}
              className={`desk-icon ${selected.includes(icon.id) ? 'selected' : ''} ${dropTarget === icon.id ? 'drop-target' : ''} ${draggingIds.includes(icon.id) ? 'dragging' : ''}`}
              style={{ left: rect.x, top: rect.y }}
              onClick={(event) => {
                event.stopPropagation()
                if (drag.current?.moved) return
                setSelected((current) => {
                  if (event.ctrlKey) return current.includes(icon.id) ? current.filter((id) => id !== icon.id) : [...current, icon.id]
                  return [icon.id]
                })
              }}
              onDoubleClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                drag.current = null
                openDesktopNode(icon)
              }}
              onContextMenu={(event) => {
                event.preventDefault()
                event.stopPropagation()
                sounds.menuPopup()
                setSelected((current) => (current.includes(icon.id) ? current : [icon.id]))
                const point = localPoint(event.clientX, event.clientY)
                setMenu({ x: point.x, y: point.y, id: icon.id })
              }}
              onDragOver={(event) => {
                if (icon.kind !== 'folder') return
                event.preventDefault()
                event.stopPropagation()
                event.dataTransfer.dropEffect = 'copy'
                setDropTarget(icon.id)
              }}
              onDrop={(event) => {
                if (icon.kind !== 'folder') return
                event.preventDefault()
                event.stopPropagation()
                setDropTarget(null)
                void importDroppedTransfer(icon.id, event.dataTransfer, useClock.getState().currentDateString())
              }}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.stopPropagation()
                const point = localPoint(event.clientX, event.clientY)
                const ids = selected.includes(icon.id) ? selected : [icon.id]
                if (!selected.includes(icon.id)) setSelected(ids)
                const origins: Record<string, { x: number; y: number }> = {}
                for (const id of ids) {
                  const node = nodes[id]
                  const nodeIndex = icons.findIndex((item) => item.id === id)
                  if (!node) continue
                  const pos = iconRect(node, nodeIndex)
                  origins[id] = { x: pos.x, y: pos.y }
                }
                drag.current = { ids, startX: point.x, startY: point.y, origins, moved: false, pointerId: event.pointerId }
              }}
            >
              <span className="desk-icon-art">
                {icon.iconBlobId && iconUrls[icon.iconBlobId] ? (
                  <img className="app-icon desk-game-icon" src={iconUrls[icon.iconBlobId]} width={32} height={32} alt="" draggable={false} />
                ) : (
                  <AppIcon id={desktopIconId(icon)} />
                )}
                {showsShortcutOverlay(icon) && <ShortcutOverlay size={16} />}
              </span>
              <span>{localizedNodeName(icon, language)}</span>
            </button>
          )
        })}
        {band && <div className="rubber" style={{ left: band.x, top: band.y, width: band.w, height: band.h }} />}
        <WindowLayer desktop={desktopSize()} />
        {menu && (
          <div className="context-menu" style={{ left: menu.x, top: menu.y }} onPointerDown={(event) => event.stopPropagation()}>
            {menu.id ? (
              <>
                <button type="button" onClick={() => { const node = nodes[menu.id!]; if (node) openDesktopNode(node); setMenu(null) }}>{t(language, 'open')}</button>
                <hr />
                <button type="button" onClick={() => { copy(selected.filter((id) => id !== 'desk-recycle')); setMenu(null) }}>{t(language, 'copy')}</button>
                <button type="button" onClick={() => { cut(selected.filter((id) => id !== 'desk-recycle' && !nodes[id]?.system)); setMenu(null) }}>{t(language, 'cut')}</button>
                <button type="button" onClick={() => {
                  const node = nodes[menu.id!]
                  if (!node) return
                  const targetId = node.kind === 'shortcut' ? node.targetId : node.id
                  mkshortcut(ROOT_IDS.desktop, `${node.name} atalho`, useClock.getState().currentDateString(), targetId, node.appId)
                  setMenu(null)
                }}>
                  {uiPair(language, "Criar atalho", "Create shortcut")}
                </button>
                <button type="button" onClick={() => { recycleSelected(selected.length > 0 ? selected : [menu.id!]); setMenu(null) }}>
                  {uiPair(language, "Remover da área de trabalho", "Remove from desktop")}
                </button>
                <button
                  type="button"
                  disabled={!nodes[menu.id] || !canRenameDesktop(nodes[menu.id]!)}
                  onClick={() => {
                    renameSelected(menu.id!)
                    setMenu(null)
                  }}
                >
                  {t(language, 'rename')}
                </button>
                <hr />
                <button type="button" onClick={() => { const node = nodes[menu.id!]; if (node) setProps(node); setMenu(null) }}>{t(language, 'properties')}</button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => { const size = desktopSize(); arrangeDesktop('name', size.width, size.height); setMenu(null) }}>
                  {uiPair(language, "Organizar ícones por nome", "Arrange icons by name")}
                </button>
                <button type="button" onClick={() => { const size = desktopSize(); arrangeDesktop('type', size.width, size.height); setMenu(null) }}>
                  {uiPair(language, "Organizar ícones por tipo", "Arrange icons by type")}
                </button>
                <button type="button" onClick={() => { const size = desktopSize(); arrangeDesktop('size', size.width, size.height); setMenu(null) }}>
                  {uiPair(language, "Organizar ícones por tamanho", "Arrange icons by size")}
                </button>
                <button type="button" onClick={() => { const size = desktopSize(); arrangeDesktop('grid', size.width, size.height); setAlignGrid(true); setMenu(null) }}>
                  {uiPair(language, "Alinhar ícones à grade", "Align icons to grid")}
                </button>
                <button type="button" onClick={() => { setAlignGrid((value) => !value); setMenu(null) }}>
                  {alignGrid ? (uiPair(language, "Desativar alinhar à grade", "Turn off snap to grid")) : (uiPair(language, "Ativar alinhar à grade", "Snap to grid"))}
                </button>
                <button type="button" onClick={() => { setSelected([]); setMenu(null) }}>{uiPair(language, "Atualizar", "Refresh")}</button>
                <hr />
                <button type="button" onClick={() => { paste(ROOT_IDS.desktop, useClock.getState().currentDateString()); setMenu(null) }}>{t(language, 'paste')}</button>
                <hr />
                <button type="button" onClick={() => { mkdir(ROOT_IDS.desktop, uiPair(language, "Nova pasta", "New folder"), useClock.getState().currentDateString()); setMenu(null) }}>{t(language, 'newFolder')}</button>
                <button type="button" onClick={() => { mkfile(ROOT_IDS.desktop, uiPair(language, "Novo documento.txt", "New document.txt"), useClock.getState().currentDateString()); setMenu(null) }}>{t(language, 'newFile')}</button>
                <button type="button" onClick={() => { setPicker(true); setMenu(null) }}>{uiPair(language, "Novo atalho...", "New shortcut...")}</button>
                <hr />
                <button type="button" onClick={() => { launchApp('display', { tab: 'desktop' }); setMenu(null) }}>{t(language, 'properties')}</button>
              </>
            )}
          </div>
        )}
        {picker && (
          <div className={`dialog desk-picker ${session.settings.os === 'retro-xp' ? 'window' : ''}`}>
            {session.settings.os === 'retro-xp' ? (
              <div className="title-bar">
                <div className="title-bar-text">{uiPair(language, "Adicionar à área de trabalho", "Add to desktop")}</div>
                <div className="title-bar-controls">
                  <button type="button" aria-label="Close" title="Fechar" onClick={() => setPicker(false)} />
                </div>
              </div>
            ) : (
              <strong>{uiPair(language, "Adicionar à área de trabalho", "Add to desktop")}</strong>
            )}
            <div className={session.settings.os === 'retro-xp' ? 'window-body' : undefined}>
              <p>{uiPair(language, "Escolha um programa para colocar na área de trabalho.", "Choose a program to place on the desktop.")}</p>
              <div className="desk-picker-list">
                {availableApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      pinDesktop(app.id as AppId, t(language, app.nameKey), useClock.getState().currentDateString())
                      setPicker(false)
                    }}
                  >
                    <AppIcon id={app.id} size={16} />
                    {t(language, app.nameKey)}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setPicker(false)}>{t(language, 'cancel')}</button>
            </div>
          </div>
        )}
        {props && (
          <div className={`dialog ${session.settings.os === 'retro-xp' ? 'window' : ''}`}>
            {session.settings.os === 'retro-xp' ? (
              <div className="title-bar">
                <div className="title-bar-text">{props.name}</div>
                <div className="title-bar-controls">
                  <button type="button" aria-label="Close" title="Fechar" onClick={() => setProps(null)} />
                </div>
              </div>
            ) : (
              <strong>{props.name}</strong>
            )}
            <div className={session.settings.os === 'retro-xp' ? 'window-body' : undefined}>
              <div className="desk-props-icon">
                {props.iconBlobId && iconUrls[props.iconBlobId] ? (
                  <img className="app-icon" src={iconUrls[props.iconBlobId]} width={32} height={32} alt="" />
                ) : (
                  <AppIcon id={desktopIconId(props)} />
                )}
              </div>
              <p>{uiPair(language, "Tipo", "Type")}: {kindLabel(props.kind, language)}</p>
              <p>{uiPair(language, "Tamanho", "Size")}: {formatBytes(props.kind === 'folder' ? folderSize({ nodes, clipboard: null }, props.id) : props.size)}</p>
              <p>{uiPair(language, "Local", "Location")}: {pathOf({ nodes, clipboard: null }, props.id)}</p>
              <p>{uiPair(language, "Data", "Date")}: {props.historicalDate}</p>
              {props.content.startsWith('emu:') && <p>{uiPair(language, "Destino", "Target")}: {props.name}</p>}
              <label className="emu-import">
                {uiPair(language, "Alterar ícone...", "Change icon...")}
                <input
                  type="file"
                  hidden
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (!file || !props) return
                    void (async () => {
                      const { isAllowedCoverImport, updateUserCover } = await import('../../emulation/imports')
                      if (!isAllowedCoverImport(file)) return
                      if (props.content.startsWith('emu:')) {
                        const game = await updateUserCover(props.content.slice(4), file)
                        if (game.coverBlobId) setIcon(props.id, game.coverBlobId)
                        setProps({ ...props, iconBlobId: game.coverBlobId ?? props.iconBlobId })
                        return
                      }
                      const bytes = new Uint8Array(await file.arrayBuffer())
                      let binary = ''
                      bytes.forEach((byte) => {
                        binary += String.fromCharCode(byte)
                      })
                      const blobId = `icon-${props.id}`
                      const { getRepositories } = await import('../../data/repositories')
                      await getRepositories().blobs.put({
                        id: blobId,
                        data: `data:${file.type || 'image/png'};base64,${btoa(binary)}`,
                      })
                      setIcon(props.id, blobId)
                      setProps({ ...props, iconBlobId: blobId })
                    })()
                  }}
                />
              </label>
              <button type="button" onClick={() => setProps(null)}>{t(language, 'ok')}</button>
            </div>
          </div>
        )}
        <AltTabOverlay />
        <WinePopups />
        <Clippy />
      </div>
      <Taskbar />
    </div>
  )
}
