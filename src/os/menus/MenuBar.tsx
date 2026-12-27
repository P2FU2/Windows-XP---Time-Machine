import { useEffect, useRef, useState } from 'react'
import { sounds } from '../../shared/audio'

export interface MenuItem {
  label: string
  onClick?: () => void
  disabled?: boolean
  separator?: boolean
  shortcut?: string
  checked?: boolean
  children?: MenuItem[]
}

export interface MenuDef {
  label: string
  items: MenuItem[]
}

function MenuEntries({
  items,
  menuLabel,
  onClose,
}: {
  items: MenuItem[]
  menuLabel: string
  onClose: () => void
}) {
  const [fly, setFly] = useState<string | null>(null)
  return (
    <>
      {items.map((item, index) =>
        item.separator ? (
          <hr key={`${menuLabel}-sep-${index}`} />
        ) : item.children?.length ? (
          <div
            key={`${menuLabel}-${item.label}-${index}`}
            className="menu-sub"
            onMouseEnter={() => setFly(item.label)}
            onMouseLeave={() => setFly((current) => (current === item.label ? null : current))}
          >
            <button type="button" disabled={item.disabled}>
              <span className="menu-check">{item.checked ? '✓' : ''}</span>
              <span className="menu-label">{item.label}</span>
              <span className="menu-accel">▸</span>
            </button>
            {fly === item.label && (
              <div className="menu-drop menu-fly">
                <MenuEntries items={item.children} menuLabel={`${menuLabel}-${item.label}`} onClose={onClose} />
              </div>
            )}
          </div>
        ) : (
          <button
            key={`${menuLabel}-${item.label}-${index}`}
            type="button"
            disabled={item.disabled}
            onClick={() => {
              sounds.menuCommand()
              item.onClick?.()
              onClose()
            }}
          >
            <>
              <span className="menu-check">{item.checked ? '✓' : ''}</span>
              <span className="menu-label">{item.label}</span>
              {item.shortcut && <span className="menu-accel">{item.shortcut}</span>}
            </>
          </button>
        ),
      )}
    </>
  )
}

export function MenuBar({ menus }: { menus: MenuDef[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div className="menu-bar" ref={root}>
      {menus.map((menu) => (
        <div key={menu.label} className="menu-root">
          <button
            type="button"
            className={open === menu.label ? 'open' : ''}
            onClick={() => {
              sounds.menuPopup()
              setOpen((current) => (current === menu.label ? null : menu.label))
            }}
            onMouseEnter={() => {
              if (open) setOpen(menu.label)
            }}
          >
            {menu.label}
          </button>
          {open === menu.label && (
            <div className="menu-drop">
              <MenuEntries items={menu.items} menuLabel={menu.label} onClose={() => setOpen(null)} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
