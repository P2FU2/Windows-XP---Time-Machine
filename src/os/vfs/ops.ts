import { ROOT_IDS, createId } from '../../shared/ids'
import { sanitizeFileName } from '../../shared/sanitize'
import type { AppId, ClipboardState, NodeKind, SortKey, VfsNode } from '../../shared/types'
import { mimeFromName } from '../../shared/format'
import { nextDesktopSlot } from '../desktop/layout'

export interface FsState {
  nodes: Record<string, VfsNode>
  clipboard: ClipboardState | null
}

export function emptyNode(partial: Partial<VfsNode> & Pick<VfsNode, 'id' | 'name' | 'kind'>): VfsNode {
  const now = Date.now()
  return {
    parentId: null,
    mime: partial.kind === 'folder' ? 'inode/directory' : 'application/octet-stream',
    size: 0,
    createdAt: now,
    modifiedAt: now,
    historicalDate: '2009-01-01',
    content: '',
    blobId: null,
    targetId: null,
    appId: null,
    deleted: false,
    originalParentId: null,
    desktopX: null,
    desktopY: null,
    system: false,
    ...partial,
  }
}

export function listChildren(state: FsState, parentId: string, includeDeleted = false): VfsNode[] {
  return Object.values(state.nodes).filter((node) => {
    if (node.parentId !== parentId) return false
    if (!includeDeleted && node.deleted) return false
    return true
  })
}

export function getNode(state: FsState, id: string): VfsNode | undefined {
  return state.nodes[id]
}

export function uniqueName(state: FsState, parentId: string, desired: string, ignoreId?: string): string {
  const base = sanitizeFileName(desired) || 'Novo item'
  const siblings = listChildren(state, parentId).filter((node) => node.id !== ignoreId)
  if (!siblings.some((node) => node.name.toLowerCase() === base.toLowerCase())) return base
  const dot = base.lastIndexOf('.')
  const stem = dot > 0 ? base.slice(0, dot) : base
  const ext = dot > 0 ? base.slice(dot) : ''
  let i = 2
  while (siblings.some((node) => node.name.toLowerCase() === `${stem} (${i})${ext}`.toLowerCase())) i += 1
  return `${stem} (${i})${ext}`
}

export function createFolder(state: FsState, parentId: string, name: string, historicalDate: string): FsState {
  const parent = state.nodes[parentId]
  if (!parent || parent.kind !== 'folder' || parent.deleted) return state
  const slot = parentId === ROOT_IDS.desktop ? nextDesktopSlot(state.nodes) : null
  const node = emptyNode({
    id: createId('fld'),
    parentId,
    name: uniqueName(state, parentId, name),
    kind: 'folder',
    historicalDate,
    system: false,
    desktopX: slot?.x ?? null,
    desktopY: slot?.y ?? null,
  })
  return { ...state, nodes: { ...state.nodes, [node.id]: node } }
}

export function createFile(
  state: FsState,
  parentId: string,
  name: string,
  historicalDate: string,
  content = '',
  mime?: string,
  blobId: string | null = null,
): FsState {
  const parent = state.nodes[parentId]
  if (!parent || parent.kind !== 'folder' || parent.deleted) return state
  const safe = uniqueName(state, parentId, name)
  const slot = parentId === ROOT_IDS.desktop ? nextDesktopSlot(state.nodes) : null
  const node = emptyNode({
    id: createId('fil'),
    parentId,
    name: safe,
    kind: 'file',
    mime: mime ?? mimeFromName(safe),
    size: content.length,
    content,
    blobId,
    historicalDate,
    desktopX: slot?.x ?? null,
    desktopY: slot?.y ?? null,
  })
  return { ...state, nodes: { ...state.nodes, [node.id]: node } }
}

export function createShortcut(
  state: FsState,
  parentId: string,
  name: string,
  historicalDate: string,
  targetId: string | null,
  appId: AppId | null,
  extra: Partial<Pick<VfsNode, 'content' | 'iconBlobId'>> = {},
): FsState {
  const slot = parentId === ROOT_IDS.desktop ? nextDesktopSlot(state.nodes) : null
  const node = emptyNode({
    id: createId('lnk'),
    parentId,
    name: uniqueName(state, parentId, name),
    kind: 'shortcut',
    mime: 'application/x-shortcut',
    targetId,
    appId,
    historicalDate,
    desktopX: slot?.x ?? null,
    desktopY: slot?.y ?? null,
    content: extra.content ?? '',
    iconBlobId: extra.iconBlobId ?? null,
  })
  return { ...state, nodes: { ...state.nodes, [node.id]: node } }
}

export function setNodeIcon(state: FsState, id: string, iconBlobId: string | null): FsState {
  const node = state.nodes[id]
  if (!node) return state
  return { ...state, nodes: { ...state.nodes, [id]: { ...node, iconBlobId, modifiedAt: Date.now() } } }
}

function canRename(node: VfsNode): boolean {
  if (node.id === 'desk-recycle' || node.id === 'desk-computer' || node.id === 'desk-docs' || node.id === 'desk-network') return false
  if (node.parentId === ROOT_IDS.desktop) return true
  return !node.system
}

function canRecycle(node: VfsNode): boolean {
  if (node.id === ROOT_IDS.recycle || node.id === 'desk-recycle') return false
  if (node.parentId === ROOT_IDS.desktop) return true
  return !node.system
}

function isDesktopTombstone(node: VfsNode): boolean {
  return node.id.startsWith('desk-') || (node.system && (node.originalParentId === ROOT_IDS.desktop || node.parentId === ROOT_IDS.desktop))
}

export function renameNode(state: FsState, id: string, name: string): FsState {
  const node = state.nodes[id]
  if (!node || !canRename(node)) return state
  const parentId = node.parentId ?? ROOT_IDS.computer
  const nextName = uniqueName(state, parentId, name, id)
  return {
    ...state,
    nodes: {
      ...state.nodes,
      [id]: { ...node, name: nextName, mime: node.kind === 'file' ? mimeFromName(nextName) : node.mime, modifiedAt: Date.now() },
    },
  }
}

function collectDescendants(state: FsState, id: string): string[] {
  const ids = [id]
  for (const child of Object.values(state.nodes).filter((node) => node.parentId === id)) {
    ids.push(...collectDescendants(state, child.id))
  }
  return ids
}

export function moveToRecycle(state: FsState, id: string): FsState {
  const node = state.nodes[id]
  if (!node || !canRecycle(node)) return state
  const ids = collectDescendants(state, id)
  const nodes = { ...state.nodes }
  for (const currentId of ids) {
    const current = nodes[currentId]
    if (!current) continue
    nodes[currentId] = {
      ...current,
      deleted: true,
      originalParentId: current.originalParentId ?? current.parentId,
      parentId: currentId === id ? ROOT_IDS.recycle : current.parentId,
      modifiedAt: Date.now(),
    }
  }
  return { ...state, nodes }
}

export function restoreNode(state: FsState, id: string): FsState {
  const node = state.nodes[id]
  if (!node || !node.deleted) return state
  const targetParent = node.originalParentId && state.nodes[node.originalParentId] ? node.originalParentId : ROOT_IDS.desktop
  const ids = collectDescendants(state, id)
  const nodes = { ...state.nodes }
  for (const currentId of ids) {
    const current = nodes[currentId]
    if (!current) continue
    nodes[currentId] = {
      ...current,
      deleted: false,
      parentId: currentId === id ? targetParent : current.parentId,
      originalParentId: null,
      name: currentId === id ? uniqueName({ ...state, nodes }, targetParent, current.name, id) : current.name,
      modifiedAt: Date.now(),
    }
  }
  return { ...state, nodes }
}

export function purgeNode(state: FsState, id: string): FsState {
  const node = state.nodes[id]
  const ids = collectDescendants(state, id)
  const nodes = { ...state.nodes }
  for (const currentId of ids) delete nodes[currentId]
  if (node && isDesktopTombstone(node)) {
    nodes[id] = {
      ...node,
      deleted: true,
      parentId: null,
      originalParentId: ROOT_IDS.desktop,
      desktopX: null,
      desktopY: null,
      modifiedAt: Date.now(),
    }
  }
  return { ...state, nodes }
}

export function emptyRecycle(state: FsState): FsState {
  const recycled = listChildren(state, ROOT_IDS.recycle, true)
  return recycled.reduce((acc, node) => purgeNode(acc, node.id), state)
}

export function writeFile(state: FsState, id: string, content: string, blobId: string | null = null): FsState {
  const node = state.nodes[id]
  if (!node || node.kind !== 'file') return state
  return {
    ...state,
    nodes: {
      ...state.nodes,
      [id]: {
        ...node,
        content,
        blobId,
        size: content.length,
        modifiedAt: Date.now(),
      },
    },
  }
}

export function setClipboard(state: FsState, mode: ClipboardState['mode'], ids: string[]): FsState {
  return { ...state, clipboard: { mode, ids } }
}

function cloneTree(state: FsState, id: string, newParentId: string, historicalDate: string): { state: FsState; newId: string } {
  const source = state.nodes[id]
  if (!source) return { state, newId: id }
  const copy = emptyNode({
    ...source,
    id: createId(source.kind === 'folder' ? 'fld' : source.kind === 'shortcut' ? 'lnk' : 'fil'),
    parentId: newParentId,
    name: uniqueName(state, newParentId, source.name),
    historicalDate,
    createdAt: Date.now(),
    modifiedAt: Date.now(),
    deleted: false,
    originalParentId: null,
    system: false,
    desktopX: null,
    desktopY: null,
  })
  let next: FsState = { ...state, nodes: { ...state.nodes, [copy.id]: copy } }
  if (source.kind === 'folder') {
    for (const child of listChildren(state, source.id, true)) {
      next = cloneTree(next, child.id, copy.id, historicalDate).state
    }
  }
  return { state: next, newId: copy.id }
}

export function pasteClipboard(state: FsState, targetParentId: string, historicalDate: string): FsState {
  if (!state.clipboard) return state
  const parent = state.nodes[targetParentId]
  if (!parent || parent.kind !== 'folder') return state
  let next = state
  for (const id of state.clipboard.ids) {
    const node = next.nodes[id]
    if (!node || node.id === 'desk-recycle' || (node.system && node.parentId !== ROOT_IDS.desktop && !node.deleted)) continue
    if (state.clipboard.mode === 'copy') {
      next = cloneTree(next, id, targetParentId, historicalDate).state
      if (targetParentId === ROOT_IDS.desktop) next = placeLooseDesktopItems(next)
    } else {
      const slot = targetParentId === ROOT_IDS.desktop ? nextDesktopSlot(next.nodes) : null
      next = {
        ...next,
        nodes: {
          ...next.nodes,
          [id]: {
            ...node,
            parentId: targetParentId,
            name: uniqueName(next, targetParentId, node.name, id),
            deleted: false,
            originalParentId: null,
            desktopX: slot?.x ?? node.desktopX,
            desktopY: slot?.y ?? node.desktopY,
            modifiedAt: Date.now(),
          },
        },
      }
    }
  }
  if (state.clipboard.mode === 'cut') next = { ...next, clipboard: null }
  return next
}

export function moveNode(state: FsState, id: string, targetParentId: string): FsState {
  const node = state.nodes[id]
  const target = state.nodes[targetParentId]
  if (!node || !target || target.kind !== 'folder') return state
  if (node.system && node.parentId !== ROOT_IDS.desktop) return state
  if (node.id === 'desk-recycle') return state
  if (id === targetParentId) return state
  if (collectDescendants(state, id).includes(targetParentId)) return state
  const slot = targetParentId === ROOT_IDS.desktop ? nextDesktopSlot(state.nodes) : null
  return {
    ...state,
    nodes: {
      ...state.nodes,
      [id]: {
        ...node,
        parentId: targetParentId,
        name: uniqueName(state, targetParentId, node.name, id),
        desktopX: slot?.x ?? (targetParentId === ROOT_IDS.desktop ? node.desktopX : null),
        desktopY: slot?.y ?? (targetParentId === ROOT_IDS.desktop ? node.desktopY : null),
        modifiedAt: Date.now(),
      },
    },
  }
}

export function placeLooseDesktopItems(state: FsState): FsState {
  let next = state
  for (const node of listChildren(next, ROOT_IDS.desktop)) {
    if (node.desktopX != null && node.desktopY != null) continue
    const slot = nextDesktopSlot(next.nodes)
    next = setDesktopPosition(next, node.id, slot.x, slot.y)
  }
  return next
}

export function sendToDesktop(state: FsState, id: string, historicalDate: string): FsState {
  const node = state.nodes[id]
  if (!node || node.deleted) return state
  if (node.parentId === ROOT_IDS.desktop) return state
  if (node.kind === 'shortcut') {
    return createShortcut(state, ROOT_IDS.desktop, node.name, historicalDate, node.targetId, node.appId, {
      content: node.content,
      iconBlobId: node.iconBlobId,
    })
  }
  return createShortcut(
    state,
    ROOT_IDS.desktop,
    node.name,
    historicalDate,
    node.kind === 'folder' || node.kind === 'file' ? node.id : node.targetId,
    node.appId ?? (node.kind === 'folder' ? 'explorer' : null),
  )
}

export function pinAppToDesktop(state: FsState, appId: AppId, name: string, historicalDate: string): FsState {
  const existing = listChildren(state, ROOT_IDS.desktop).find((node) => node.appId === appId && !node.targetId)
  if (existing) return state
  return createShortcut(state, ROOT_IDS.desktop, name, historicalDate, null, appId)
}

export function applyDesktopLayout(state: FsState, layout: Record<string, { x: number; y: number }>): FsState {
  const nodes = { ...state.nodes }
  for (const [id, point] of Object.entries(layout)) {
    const node = nodes[id]
    if (!node) continue
    nodes[id] = { ...node, desktopX: point.x, desktopY: point.y }
  }
  return { ...state, nodes }
}

export function setDesktopPosition(state: FsState, id: string, x: number, y: number): FsState {
  const node = state.nodes[id]
  if (!node) return state
  return { ...state, nodes: { ...state.nodes, [id]: { ...node, desktopX: x, desktopY: y } } }
}

export function sortNodes(nodes: VfsNode[], key: SortKey, dir: 'asc' | 'desc' = 'asc'): VfsNode[] {
  const factor = dir === 'asc' ? 1 : -1
  return [...nodes].sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1
    if (b.kind === 'folder' && a.kind !== 'folder') return 1
    let cmp = 0
    if (key === 'name') cmp = a.name.localeCompare(b.name, 'pt-BR')
    if (key === 'size') cmp = a.size - b.size
    if (key === 'type') cmp = a.mime.localeCompare(b.mime)
    if (key === 'date') cmp = a.modifiedAt - b.modifiedAt
    return cmp * factor
  })
}

export function searchNodes(state: FsState, query: string): VfsNode[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return Object.values(state.nodes).filter((node) => !node.deleted && node.name.toLowerCase().includes(q))
}

export function pathOf(state: FsState, id: string): string {
  const parts: string[] = []
  let current: VfsNode | undefined = state.nodes[id]
  while (current) {
    parts.unshift(current.name)
    current = current.parentId ? state.nodes[current.parentId] : undefined
  }
  return parts.join('\\')
}

export function foldName(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export function resolvePath(state: FsState, cwdId: string, input: string): VfsNode | undefined {
  const raw = input.trim()
  if (!raw || raw === '.') return state.nodes[cwdId]
  if (raw === '..') {
    const current = state.nodes[cwdId]
    return current?.parentId ? state.nodes[current.parentId] : current
  }
  const normalized = raw.replace(/\//g, '\\')
  let currentId = cwdId
  if (/^[a-zA-Z]:\\?/.test(normalized) || normalized.toLowerCase().startsWith('computador')) {
    currentId = ROOT_IDS.disk
  }
  const parts = normalized
    .replace(/^[a-zA-Z]:\\?/, '')
    .split('\\')
    .filter(Boolean)
  if (normalized.toLowerCase().startsWith('computador')) {
    currentId = ROOT_IDS.computer
  }
  for (const part of parts) {
    if (part === '.') continue
    if (part === '..') {
      const current = state.nodes[currentId]
      currentId = current?.parentId ?? currentId
      continue
    }
    const child = listChildren(state, currentId).find((node) => foldName(node.name) === foldName(part))
    if (!child) return undefined
    currentId = child.id
  }
  return state.nodes[currentId]
}

export function folderSize(state: FsState, id: string): number {
  const node = state.nodes[id]
  if (!node) return 0
  if (node.kind !== 'folder') return node.size
  return listChildren(state, id, true).reduce((sum, child) => sum + folderSize(state, child.id), 0)
}

export function kindLabel(kind: NodeKind, language: import('../../shared/types').Language = 'pt'): string {
  const text = kind === 'folder' ? 'Pasta' : kind === 'shortcut' ? 'Atalho' : 'Arquivo'
  return language === 'pt' ? text : language === 'es' ? (kind === 'folder' ? 'Carpeta' : kind === 'shortcut' ? 'Acceso directo' : 'Archivo') : kind === 'folder' ? 'Folder' : kind === 'shortcut' ? 'Shortcut' : 'File'
}
