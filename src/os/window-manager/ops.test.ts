import { describe, expect, it } from 'vitest'
import type { WindowRecord } from '../../shared/types'
import { closeWindow, cycleWindows, focusWindow, minimizeWindow, nextZ, toggleMaximize, topWindow } from './ops'

function win(id: string, z: number): WindowRecord {
  return {
    id,
    appId: 'notepad',
    title: id,
    x: 10,
    y: 10,
    width: 300,
    height: 200,
    minWidth: 200,
    minHeight: 120,
    z,
    minimized: false,
    maximized: false,
    prevBounds: null,
    payload: {},
  }
}

describe('window manager', () => {
  it('focus raises z-index', () => {
    const windows = focusWindow([win('a', 11), win('b', 12)], 'a')
    expect(topWindow(windows)?.id).toBe('a')
    expect(nextZ(windows)).toBeGreaterThan(12)
  })

  it('minimize hides from top window and cycle restores order', () => {
    let windows = [win('a', 11), win('b', 12)]
    windows = minimizeWindow(windows, 'b')
    expect(topWindow(windows)?.id).toBe('a')
    expect(cycleWindows(windows, 'a')).toBe('b')
  })

  it('maximize stores previous bounds and close removes the window', () => {
    let windows = toggleMaximize([win('a', 11)], 'a', { x: 0, y: 0, width: 800, height: 600 })
    expect(windows[0].maximized).toBe(true)
    expect(windows[0].prevBounds?.width).toBe(300)
    windows = closeWindow(windows, 'a')
    expect(windows).toHaveLength(0)
  })
})
