import { useCallback, useRef, type PointerEvent } from 'react'
import { getApp } from '../../apps/registry'
import { AppIcon, type IconId } from '../../apps/icons'
import type { WindowRecord } from '../../shared/types'
import { useSession } from '../session/store'
import { useWindows } from './store'
import { summonClippy } from '../clippy/store'
import { localizedTitle, ui } from '../../shared/ui'

function CaptionGlyph({ kind }: { kind: 'min' | 'max' | 'restore' | 'close' }) {
  if (kind === 'min') {
    return (
      <svg viewBox="0 0 10 10" aria-hidden="true">
        <rect x="1" y="7" width="8" height="2" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'restore') {
    return (
      <svg viewBox="0 0 10 10" aria-hidden="true">
        <path d="M3 1h6v6H8V3H3z" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M1 3h6v6H1z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    )
  }
  if (kind === 'max') {
    return (
      <svg viewBox="0 0 10 10" aria-hidden="true">
        <rect x="1.2" y="1.2" width="7.6" height="7.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
    </svg>
  )
}

function WindowFrame({
  win,
  os,
  desktop,
}: {
  win: WindowRecord
  os: string
  desktop: { width: number; height: number }
}) {
  const focus = useWindows((s) => s.focus)
  const close = useWindows((s) => s.close)
  const minimize = useWindows((s) => s.minimize)
  const toggleMax = useWindows((s) => s.toggleMax)
  const move = useWindows((s) => s.move)
  const resize = useWindows((s) => s.resize)
  const setTitle = useWindows((s) => s.setTitle)
  const setIcon = useWindows((s) => s.setIcon)
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const sizing = useRef<{ id: string; startX: number; startY: number; x: number; y: number; w: number; h: number; dir: string } | null>(null)
  const focusedId = useWindows((s) => s.focused()?.id)
  const app = getApp(win.appId)
  const updateTitle = useCallback((title: string) => setTitle(win.id, title), [setTitle, win.id])
  const updateIcon = useCallback((icon: string) => setIcon(win.id, icon), [setIcon, win.id])
  const titleIcon = (win.icon || win.appId) as IconId
  const language = useSession((s) => s.settings.language)
  const shownTitle = localizedTitle(language, win.title)
  const xp = os === 'retro-xp'

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (win.maximized) return
    if ((event.target as HTMLElement).closest('.win-controls, .title-bar-controls')) return
    drag.current = { id: win.id, dx: event.clientX - win.x, dy: event.clientY - win.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  return (
    <section
      className={`os-window os-${os} ${xp ? 'window' : ''} ${win.maximized ? 'max' : ''} ${focusedId === win.id ? '' : 'inactive'}`}
      style={{ left: win.x, top: win.y, width: win.width, height: win.height, zIndex: win.z }}
      onMouseDown={() => focus(win.id)}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {xp ? (
        <div
          className="title-bar"
          onDoubleClick={() => {
            if (win.appId === 'display' || win.appId === 'datetime' || win.appId === 'taskbar' || win.appId === 'calculator') return
            toggleMax(win.id, { x: 0, y: 0, width: desktop.width, height: desktop.height })
          }}
          onPointerDown={startDrag}
          onPointerMove={(event) => {
            if (!drag.current || drag.current.id !== win.id) return
            move(win.id, event.clientX - drag.current.dx, event.clientY - drag.current.dy)
          }}
          onPointerUp={() => {
            drag.current = null
          }}
        >
          <div className="title-bar-text">
            <AppIcon id={titleIcon} size={16} />
            <span>{shownTitle}</span>
          </div>
          <div className="title-bar-controls">
            {win.appId !== 'display' && win.appId !== 'datetime' && win.appId !== 'taskbar' && (
              <>
                <button
                  type="button"
                  aria-label="Minimize"
                  title={ui(language, 'Minimizar')}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => minimize(win.id)}
                />
                <button
                  type="button"
                  aria-label={win.maximized ? 'Restore' : 'Maximize'}
                  title={ui(language, win.maximized ? 'Restaurar' : 'Maximizar')}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => toggleMax(win.id, { x: 0, y: 0, width: desktop.width, height: desktop.height })}
                />
              </>
            )}
            {(win.appId === 'display' || win.appId === 'datetime' || win.appId === 'taskbar') && (
              <button
                type="button"
                aria-label="Help"
                title={ui(language, 'Ajuda')}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => summonClippy()}
              />
            )}
            <button
              type="button"
              aria-label="Close"
              title={ui(language, 'Fechar')}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => close(win.id)}
            />
          </div>
        </div>
      ) : (
        <header
          onDoubleClick={() => toggleMax(win.id, { x: 0, y: 0, width: desktop.width, height: desktop.height })}
          onPointerDown={startDrag}
          onPointerMove={(event) => {
            if (!drag.current || drag.current.id !== win.id) return
            move(win.id, event.clientX - drag.current.dx, event.clientY - drag.current.dy)
          }}
          onPointerUp={() => {
            drag.current = null
          }}
        >
          <AppIcon id={titleIcon} size={16} />
          <span>{shownTitle}</span>
          <div className="win-controls">
            <button
              type="button"
              className="win-min"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => minimize(win.id)}
              aria-label="Minimizar"
            >
              <CaptionGlyph kind="min" />
            </button>
            <button
              type="button"
              className="win-max"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => toggleMax(win.id, { x: 0, y: 0, width: desktop.width, height: desktop.height })}
              aria-label={win.maximized ? 'Restaurar' : 'Maximizar'}
            >
              <CaptionGlyph kind={win.maximized ? 'restore' : 'max'} />
            </button>
            <button
              type="button"
              className="win-close"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => close(win.id)}
              aria-label="Fechar"
            >
              <CaptionGlyph kind="close" />
            </button>
          </div>
        </header>
      )}
      <div className={xp ? 'win-body window-body' : 'win-body'}>
        {app?.render({
          windowId: win.id,
          payload: win.payload,
          setTitle: updateTitle,
          setIcon: updateIcon,
        })}
      </div>
      {!win.maximized && win.appId !== 'display' && win.appId !== 'datetime' && win.appId !== 'taskbar' && win.appId !== 'calculator' && win.appId !== 'download' &&
        ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((dir) => (
          <i
            key={dir}
            className={`resize ${dir}`}
            onPointerDown={(event) => {
              event.stopPropagation()
              sizing.current = {
                id: win.id,
                startX: event.clientX,
                startY: event.clientY,
                x: win.x,
                y: win.y,
                w: win.width,
                h: win.height,
                dir,
              }
              ;(event.target as HTMLElement).setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              const current = sizing.current
              if (!current || current.id !== win.id) return
              const dx = event.clientX - current.startX
              const dy = event.clientY - current.startY
              let { x, y, w, h } = current
              if (current.dir.includes('e')) w += dx
              if (current.dir.includes('s')) h += dy
              if (current.dir.includes('w')) {
                x += dx
                w -= dx
              }
              if (current.dir.includes('n')) {
                y += dy
                h -= dy
              }
              resize(win.id, { x, y, width: w, height: h })
            }}
            onPointerUp={() => {
              sizing.current = null
            }}
          />
        ))}
    </section>
  )
}

export function WindowLayer({ desktop }: { desktop: { width: number; height: number } }) {
  const windows = useWindows((s) => s.windows)
  const os = useSession((s) => s.settings.os)

  return (
    <div className="window-layer">
      {windows
        .filter((win) => !win.minimized)
        .map((win) => (
          <WindowFrame key={win.id} win={win} os={os} desktop={desktop} />
        ))}
    </div>
  )
}

export function AltTabOverlay() {
  const open = useSession((s) => s.altTabOpen)
  const language = useSession((s) => s.settings.language)
  const windows = useWindows((s) => s.windows)
  if (!open) return null
  return (
    <div className="alt-tab">
      {windows.map((win) => (
        <div key={win.id}>
          <AppIcon id={(win.icon || win.appId) as IconId} />
          <span>{localizedTitle(language, win.title)}</span>
        </div>
      ))}
    </div>
  )
}
