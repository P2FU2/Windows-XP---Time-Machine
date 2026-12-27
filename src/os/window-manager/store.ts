import { create } from 'zustand'
import { createId } from '../../shared/ids'
import type { WindowRecord } from '../../shared/types'
import {
  closeWindow,
  cycleWindows,
  focusWindow,
  minimizeWindow,
  moveWindow,
  nextZ,
  resizeWindow,
  restoreWindow,
  toggleMaximize,
  topWindow,
} from './ops'
import { sounds } from '../../shared/audio'
import { allowClose, setCloseGuard } from './closeGuard'

interface WindowStore {
  windows: WindowRecord[]
  open: (input: Omit<WindowRecord, 'id' | 'z' | 'minimized' | 'maximized' | 'prevBounds'> & { singleton?: boolean }) => string
  focus: (id: string) => void
  close: (id: string) => void
  minimize: (id: string) => void
  restore: (id: string) => void
  toggleMax: (id: string, desktop: { x: number; y: number; width: number; height: number }) => void
  move: (id: string, x: number, y: number) => void
  resize: (id: string, bounds: { x: number; y: number; width: number; height: number }) => void
  setTitle: (id: string, title: string) => void
  setIcon: (id: string, icon: string) => void
  minimizeAll: () => void
  cascade: (desktop: { width: number; height: number }) => void
  tile: (desktop: { width: number; height: number }, direction: 'horizontal' | 'vertical') => void
  cycle: (reverse?: boolean) => void
  focused: () => WindowRecord | undefined
  closeAll: () => void
}

export const useWindows = create<WindowStore>((set, get) => ({
  windows: [],
  open: (input) => {
    if (input.appId === 'wine' && input.payload.guestId) {
      const existing = get().windows.find((win) => win.appId === 'wine' && win.payload.guestId === input.payload.guestId)
      if (existing) {
        set({ windows: focusWindow(get().windows, existing.id) })
        return existing.id
      }
    }
    if (input.appId === 'wine' && !input.payload.guestId) {
      const existing = get().windows.find(
        (win) =>
          win.appId === 'wine' &&
          !win.payload.guestId &&
          ((input.payload.fileId && win.payload.fileId === input.payload.fileId) ||
            (input.payload.programId && win.payload.programId === input.payload.programId) ||
            (input.payload.uninstallId && win.payload.uninstallId === input.payload.uninstallId)),
      )
      if (existing) {
        set({ windows: focusWindow(get().windows, existing.id) })
        return existing.id
      }
    }
    if (input.appId === 'emu-player' && input.payload.gameId) {
      const existing = get().windows.find((win) => win.appId === 'emu-player' && win.payload.gameId === input.payload.gameId)
      if (existing) {
        set({ windows: focusWindow(get().windows, existing.id) })
        return existing.id
      }
    }
    if (input.appId === 'messenger' || input.appId === 'icq') {
      const existing = get().windows.find((win) => win.appId === input.appId && (win.payload.peerId || '') === (input.payload.peerId || ''))
      if (existing) {
        set({ windows: focusWindow(get().windows, existing.id) })
        return existing.id
      }
    }
    if (input.singleton) {
      const existing = get().windows.find((win) => win.appId === input.appId && (!input.payload.fileId || win.payload.fileId === input.payload.fileId))
      if (existing && input.appId !== 'notepad' && input.appId !== 'viewer' && input.appId !== 'explorer') {
        const next = get().windows.map((win) => (win.id === existing.id ? { ...win, payload: { ...win.payload, ...input.payload, openNonce: String(Date.now()) } } : win))
        set({ windows: focusWindow(next, existing.id) })
        return existing.id
      }
      if (existing && input.payload.fileId && existing.payload.fileId === input.payload.fileId) {
        set({ windows: focusWindow(get().windows, existing.id) })
        return existing.id
      }
    }
    const id = createId('win')
    const record: WindowRecord = {
      id,
      appId: input.appId,
      title: input.title,
      x: input.x,
      y: input.y,
      width: input.width,
      height: input.height,
      minWidth: input.minWidth,
      minHeight: input.minHeight,
      z: nextZ(get().windows),
      minimized: false,
      maximized: false,
      prevBounds: null,
      payload: input.payload,
    }
    set({ windows: [...get().windows, record] })
    return id
  },
  focus: (id) => set({ windows: focusWindow(get().windows, id) }),
  close: (id) => {
    if (!allowClose(id)) return
    setCloseGuard(id, null)
    sounds.closeProgram()
    set({ windows: closeWindow(get().windows, id) })
  },
  minimize: (id) => {
    sounds.minimize()
    set({ windows: minimizeWindow(get().windows, id) })
  },
  restore: (id) => {
    sounds.restore()
    set({ windows: restoreWindow(get().windows, id) })
  },
  toggleMax: (id, desktop) => {
    const current = get().windows.find((win) => win.id === id)
    if (current?.maximized) sounds.restore()
    else sounds.maximize()
    set({ windows: toggleMaximize(get().windows, id, desktop) })
  },
  move: (id, x, y) => set({ windows: moveWindow(get().windows, id, x, y) }),
  resize: (id, bounds) => set({ windows: resizeWindow(get().windows, id, bounds) }),
  setTitle: (id, title) =>
    set({ windows: get().windows.map((win) => (win.id === id ? { ...win, title } : win)) }),
  setIcon: (id, icon) =>
    set({ windows: get().windows.map((win) => (win.id === id ? { ...win, icon } : win)) }),
  minimizeAll: () => {
    sounds.minimize()
    set({ windows: get().windows.map((win) => ({ ...win, minimized: true })) })
  },
  cascade: (desktop) => {
    const visible = get().windows.filter((win) => !win.minimized)
    set({
      windows: get().windows.map((win) => {
        const index = visible.findIndex((item) => item.id === win.id)
        if (index < 0) return win
        const width = Math.min(Math.max(win.minWidth, 520), Math.max(320, desktop.width - 80))
        const height = Math.min(Math.max(win.minHeight, 360), Math.max(240, desktop.height - 80))
        return {
          ...win,
          maximized: false,
          prevBounds: null,
          x: 24 + index * 24,
          y: 24 + index * 24,
          width,
          height,
        }
      }),
    })
  },
  tile: (desktop, direction) => {
    const visible = get().windows.filter((win) => !win.minimized)
    if (visible.length === 0) return
    set({
      windows: get().windows.map((win) => {
        const index = visible.findIndex((item) => item.id === win.id)
        if (index < 0) return win
        if (direction === 'horizontal') {
          const height = Math.max(win.minHeight, Math.floor(desktop.height / visible.length))
          return { ...win, maximized: false, prevBounds: null, x: 0, y: index * height, width: desktop.width, height }
        }
        const width = Math.max(win.minWidth, Math.floor(desktop.width / visible.length))
        return { ...win, maximized: false, prevBounds: null, x: index * width, y: 0, width, height: desktop.height }
      }),
    })
  },
  cycle: (reverse = false) => {
    const current = topWindow(get().windows)?.id ?? null
    const next = cycleWindows(get().windows, current, reverse)
    if (next) set({ windows: restoreWindow(get().windows, next) })
  },
  focused: () => topWindow(get().windows),
  closeAll: () => {
    const ids = get().windows.map((win) => win.id)
    ids.forEach((id) => get().close(id))
  },
}))

export function cascadeOffset(count: number): { x: number; y: number } {
  const step = (count % 8) * 24
  return { x: 80 + step, y: 40 + step }
}
