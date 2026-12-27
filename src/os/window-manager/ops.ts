import type { WindowBounds, WindowRecord } from '../../shared/types'

export function nextZ(windows: WindowRecord[]): number {
  return windows.reduce((max, win) => Math.max(max, win.z), 10) + 1
}

export function focusWindow(windows: WindowRecord[], id: string): WindowRecord[] {
  const z = nextZ(windows)
  return windows.map((win) => (win.id === id ? { ...win, z, minimized: false } : win))
}

export function minimizeWindow(windows: WindowRecord[], id: string): WindowRecord[] {
  return windows.map((win) => (win.id === id ? { ...win, minimized: true } : win))
}

export function closeWindow(windows: WindowRecord[], id: string): WindowRecord[] {
  return windows.filter((win) => win.id !== id)
}

export function moveWindow(windows: WindowRecord[], id: string, x: number, y: number): WindowRecord[] {
  return windows.map((win) => (win.id === id && !win.maximized ? { ...win, x, y } : win))
}

export function resizeWindow(
  windows: WindowRecord[],
  id: string,
  bounds: WindowBounds,
): WindowRecord[] {
  return windows.map((win) => {
    if (win.id !== id || win.maximized) return win
    return {
      ...win,
      x: bounds.x,
      y: bounds.y,
      width: Math.max(win.minWidth, bounds.width),
      height: Math.max(win.minHeight, bounds.height),
    }
  })
}

export function toggleMaximize(
  windows: WindowRecord[],
  id: string,
  desktop: WindowBounds,
): WindowRecord[] {
  return windows.map((win) => {
    if (win.id !== id) return win
    if (win.maximized && win.prevBounds) {
      return { ...win, maximized: false, ...win.prevBounds, prevBounds: null }
    }
    return {
      ...win,
      maximized: true,
      prevBounds: { x: win.x, y: win.y, width: win.width, height: win.height },
      x: desktop.x,
      y: desktop.y,
      width: desktop.width,
      height: desktop.height,
    }
  })
}

export function restoreWindow(windows: WindowRecord[], id: string): WindowRecord[] {
  return focusWindow(
    windows.map((win) => (win.id === id ? { ...win, minimized: false } : win)),
    id,
  )
}

export function topWindow(windows: WindowRecord[]): WindowRecord | undefined {
  return [...windows].filter((win) => !win.minimized).sort((a, b) => b.z - a.z)[0]
}

export function cycleWindows(windows: WindowRecord[], currentId: string | null, reverse = false): string | null {
  const ordered = [...windows].sort((a, b) => a.z - b.z)
  if (ordered.length === 0) return null
  const index = ordered.findIndex((win) => win.id === currentId)
  if (index < 0) return ordered[ordered.length - 1]?.id ?? null
  const next = reverse
    ? (index - 1 + ordered.length) % ordered.length
    : (index + 1) % ordered.length
  return ordered[next]?.id ?? null
}
