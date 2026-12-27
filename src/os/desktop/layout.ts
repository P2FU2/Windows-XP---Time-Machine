import { ROOT_IDS } from '../../shared/ids'
import type { SortKey, VfsNode } from '../../shared/types'

export const DESK_ORIGIN = 16
export const DESK_COL = 96
export const DESK_ROW = 80
export const DESK_ICON_W = 76
export const DESK_ICON_H = 74

export type DesktopPoint = { x: number; y: number }

export function clampDesktop(x: number, y: number, width: number, height: number): DesktopPoint {
  return {
    x: Math.min(Math.max(0, x), Math.max(0, width - DESK_ICON_W)),
    y: Math.min(Math.max(0, y), Math.max(0, height - DESK_ICON_H)),
  }
}

export function snapDesktop(x: number, y: number, width: number, height: number): DesktopPoint {
  const snapped = {
    x: DESK_ORIGIN + Math.round((x - DESK_ORIGIN) / DESK_COL) * DESK_COL,
    y: DESK_ORIGIN + Math.round((y - DESK_ORIGIN) / DESK_ROW) * DESK_ROW,
  }
  return clampDesktop(snapped.x, snapped.y, width, height)
}

export function desktopIcons(nodes: Record<string, VfsNode>): VfsNode[] {
  return Object.values(nodes).filter((node) => node.parentId === ROOT_IDS.desktop && !node.deleted)
}

export function iconRect(node: VfsNode, index = 0): { x: number; y: number; w: number; h: number } {
  return {
    x: node.desktopX ?? DESK_ORIGIN + Math.floor(index / 6) * DESK_COL,
    y: node.desktopY ?? DESK_ORIGIN + (index % 6) * DESK_ROW,
    w: DESK_ICON_W,
    h: DESK_ICON_H,
  }
}

export function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function nextDesktopSlot(nodes: Record<string, VfsNode>, width = 1024, height = 700): DesktopPoint {
  const icons = desktopIcons(nodes)
  const rows = Math.max(1, Math.floor((height - DESK_ORIGIN * 2) / DESK_ROW))
  const cols = Math.max(1, Math.floor((width - DESK_ORIGIN * 2) / DESK_COL) + 8)
  for (let col = 0; col < cols; col += 1) {
    for (let row = 0; row < rows; row += 1) {
      const slot = { x: DESK_ORIGIN + col * DESK_COL, y: DESK_ORIGIN + row * DESK_ROW, w: DESK_ICON_W, h: DESK_ICON_H }
      const taken = icons.some((icon, index) => rectsOverlap(slot, iconRect(icon, index)))
      if (!taken) return { x: slot.x, y: slot.y }
    }
  }
  return { x: DESK_ORIGIN, y: DESK_ORIGIN }
}

export function organizeDesktopIcons(
  nodes: Record<string, VfsNode>,
  key: SortKey,
  width: number,
  height: number,
): Record<string, { x: number; y: number }> {
  const icons = desktopIcons(nodes)
  const recycle = icons.find((node) => node.id === 'desk-recycle')
  const rest = icons
    .filter((node) => node.id !== 'desk-recycle')
    .sort((a, b) => {
      if (a.kind === 'folder' && b.kind !== 'folder') return -1
      if (b.kind === 'folder' && a.kind !== 'folder') return 1
      if (key === 'size') return a.size - b.size || a.name.localeCompare(b.name, 'pt-BR')
      if (key === 'type') return a.mime.localeCompare(b.mime) || a.name.localeCompare(b.name, 'pt-BR')
      if (key === 'date') return a.modifiedAt - b.modifiedAt || a.name.localeCompare(b.name, 'pt-BR')
      return a.name.localeCompare(b.name, 'pt-BR')
    })
  const rows = Math.max(1, Math.floor((height - DESK_ORIGIN * 2 - DESK_ROW) / DESK_ROW))
  const placed: Record<string, { x: number; y: number }> = {}
  rest.forEach((node, index) => {
    const col = Math.floor(index / rows)
    const row = index % rows
    placed[node.id] = snapDesktop(DESK_ORIGIN + col * DESK_COL, DESK_ORIGIN + row * DESK_ROW, width, height)
  })
  if (recycle) {
    placed[recycle.id] = snapDesktop(Math.max(DESK_ORIGIN, width - DESK_COL - 8), Math.max(DESK_ORIGIN, height - DESK_ICON_H - 8), width, height)
  }
  return placed
}

export function alignDesktopIcons(
  nodes: Record<string, VfsNode>,
  width: number,
  height: number,
): Record<string, { x: number; y: number }> {
  const placed: Record<string, { x: number; y: number }> = {}
  desktopIcons(nodes).forEach((node, index) => {
    const rect = iconRect(node, index)
    placed[node.id] = snapDesktop(rect.x, rect.y, width, height)
  })
  return placed
}
