import { create } from 'zustand'
import { getRepositories } from '../../data/repositories'
import { ROOT_IDS, createId } from '../../shared/ids'
import type { AppId, SortKey, VfsNode } from '../../shared/types'
import { sounds } from '../../shared/audio'
import { isAllowedLocalImport, sanitizeFileName } from '../../shared/sanitize'
import { getStoredBlob, putStoredBlob } from '../../emulation/storage'
import { mimeFromName } from '../../shared/format'
import {
  applyDesktopLayout,
  createFile,
  createFolder,
  createShortcut,
  emptyRecycle,
  listChildren,
  moveNode,
  moveToRecycle,
  pasteClipboard,
  pinAppToDesktop,
  placeLooseDesktopItems,
  purgeNode,
  renameNode,
  resolvePath,
  restoreNode,
  searchNodes,
  sendToDesktop,
  setClipboard,
  setDesktopPosition,
  setNodeIcon,
  sortNodes,
  writeFile,
  type FsState,
} from './ops'
import { alignDesktopIcons, organizeDesktopIcons } from '../desktop/layout'

interface VfsStore extends FsState {
  cwdPrompt: string
  explorerCwd: string
  sortKey: SortKey
  sortDir: 'asc' | 'desc'
  load: (nodes: VfsNode[]) => void
  persist: () => Promise<void>
  mkdir: (parentId: string, name: string, historicalDate: string) => VfsNode | undefined
  mkfile: (parentId: string, name: string, historicalDate: string, content?: string) => VfsNode | undefined
  mkshortcut: (parentId: string, name: string, historicalDate: string, targetId: string | null, appId: AppId | null) => void
  pinGameShortcut: (name: string, historicalDate: string, gameId: string, iconBlobId?: string | null) => string
  setIcon: (id: string, iconBlobId: string | null) => void
  rename: (id: string, name: string) => void
  recycle: (id: string) => void
  restore: (id: string) => void
  purge: (id: string) => void
  emptyBin: () => void
  copy: (ids: string[]) => void
  cut: (ids: string[]) => void
  paste: (parentId: string, historicalDate: string) => void
  move: (id: string, parentId: string) => void
  saveContent: (id: string, content: string, blobId?: string | null) => void
  placeDesktop: (id: string, x: number, y: number) => void
  arrangeDesktop: (mode: 'name' | 'type' | 'size' | 'date' | 'grid', width: number, height: number) => void
  sendDesktop: (id: string, historicalDate: string) => void
  pinDesktop: (appId: AppId, name: string, historicalDate: string) => void
  setExplorerCwd: (id: string) => void
  setPromptCwd: (id: string) => void
  setSort: (key: SortKey) => void
  children: (parentId: string, includeDeleted?: boolean) => VfsNode[]
  search: (query: string) => VfsNode[]
  resolve: (cwdId: string, path: string) => VfsNode | undefined
  importLocal: (parentId: string, file: File, historicalDate: string) => Promise<VfsNode | undefined>
  importBlob: (parentId: string, name: string, blob: Blob, historicalDate: string, mime?: string) => Promise<VfsNode | undefined>
  blobUrl: (blobId: string) => Promise<string | null>
  readBlob: (blobId: string) => Promise<Blob | null>
}

function nodesFrom(state: FsState): VfsNode[] {
  return Object.values(state.nodes)
}

export const useVfs = create<VfsStore>((set, get) => ({
  nodes: {},
  clipboard: null,
  cwdPrompt: ROOT_IDS.disk,
  explorerCwd: ROOT_IDS.computer,
  sortKey: 'name',
  sortDir: 'asc',
  load: (nodes) => {
    const map: Record<string, VfsNode> = {}
    for (const node of nodes) map[node.id] = node
    set({ nodes: map })
  },
  persist: async () => {
    await getRepositories().files.saveAll(nodesFrom(get()))
  },
  mkdir: (parentId, name, historicalDate) => {
    const before = new Set(Object.keys(get().nodes))
    const next = placeLooseDesktopItems(createFolder(get(), parentId, name, historicalDate))
    set({ nodes: next.nodes })
    return Object.values(next.nodes).find((node) => !before.has(node.id))
  },
  mkfile: (parentId, name, historicalDate, content = '') => {
    const before = new Set(Object.keys(get().nodes))
    const next = placeLooseDesktopItems(createFile(get(), parentId, name, historicalDate, content))
    set({ nodes: next.nodes })
    return Object.values(next.nodes).find((node) => !before.has(node.id))
  },
  mkshortcut: (parentId, name, historicalDate, targetId, appId) => {
    const next = placeLooseDesktopItems(createShortcut(get(), parentId, name, historicalDate, targetId, appId))
    set({ nodes: next.nodes })
  },
  pinGameShortcut: (name, historicalDate, gameId, iconBlobId = null) => {
    if (!get().nodes[ROOT_IDS.desktop]) return ''
    const existing = Object.values(get().nodes).find(
      (node) => node.parentId === ROOT_IDS.desktop && !node.deleted && node.content === `emu:${gameId}`,
    )
    if (existing) {
      if (iconBlobId && existing.iconBlobId !== iconBlobId) {
        set({ nodes: setNodeIcon(get(), existing.id, iconBlobId).nodes })
      }
      return existing.id
    }
    const next = placeLooseDesktopItems(
      createShortcut(get(), ROOT_IDS.desktop, name, historicalDate, null, 'emu-player', {
        content: `emu:${gameId}`,
        iconBlobId,
      }),
    )
    set({ nodes: next.nodes })
    return Object.values(next.nodes).find((node) => node.content === `emu:${gameId}` && node.parentId === ROOT_IDS.desktop)?.id ?? ''
  },
  setIcon: (id, iconBlobId) => set({ nodes: setNodeIcon(get(), id, iconBlobId).nodes }),
  rename: (id, name) => set({ nodes: renameNode(get(), id, name).nodes }),
  recycle: (id) => {
    sounds.recycle()
    set({ nodes: moveToRecycle(get(), id).nodes })
  },
  restore: (id) => {
    sounds.restore()
    set({ nodes: placeLooseDesktopItems(restoreNode(get(), id)).nodes })
  },
  purge: (id) => {
    sounds.recycle()
    set({ nodes: purgeNode(get(), id).nodes })
  },
  emptyBin: () => {
    sounds.emptyRecycle()
    set({ nodes: emptyRecycle(get()).nodes })
  },
  copy: (ids) => set({ clipboard: setClipboard(get(), 'copy', ids).clipboard }),
  cut: (ids) => set({ clipboard: setClipboard(get(), 'cut', ids).clipboard }),
  paste: (parentId, historicalDate) => {
    const next = placeLooseDesktopItems(pasteClipboard(get(), parentId, historicalDate))
    set({ nodes: next.nodes, clipboard: next.clipboard })
  },
  move: (id, parentId) => set({ nodes: placeLooseDesktopItems(moveNode(get(), id, parentId)).nodes }),
  saveContent: (id, content, blobId = null) => set({ nodes: writeFile(get(), id, content, blobId).nodes }),
  placeDesktop: (id, x, y) => set({ nodes: setDesktopPosition(get(), id, x, y).nodes }),
  arrangeDesktop: (mode, width, height) => {
    const layout = mode === 'grid' ? alignDesktopIcons(get().nodes, width, height) : organizeDesktopIcons(get().nodes, mode, width, height)
    set({ nodes: applyDesktopLayout(get(), layout).nodes })
  },
  sendDesktop: (id, historicalDate) => set({ nodes: sendToDesktop(get(), id, historicalDate).nodes }),
  pinDesktop: (appId, name, historicalDate) => set({ nodes: pinAppToDesktop(get(), appId, name, historicalDate).nodes }),
  setExplorerCwd: (explorerCwd) => set({ explorerCwd }),
  setPromptCwd: (cwdPrompt) => set({ cwdPrompt }),
  setSort: (key) =>
    set((state) => ({
      sortKey: key,
      sortDir: state.sortKey === key && state.sortDir === 'asc' ? 'desc' : 'asc',
    })),
  children: (parentId, includeDeleted = false) => sortNodes(listChildren(get(), parentId, includeDeleted), get().sortKey, get().sortDir),
  search: (query) => searchNodes(get(), query),
  resolve: (cwdId, path) => resolvePath(get(), cwdId, path),
  importLocal: async (parentId, file, historicalDate) => {
    if (!isAllowedLocalImport(file)) {
      sounds.hardwareFail()
      return undefined
    }
    sounds.hardwareInsert()
    return get().importBlob(parentId, file.name, file, historicalDate, file.type)
  },
  importBlob: async (parentId, rawName, blob, historicalDate, mimeHint) => {
    const name = sanitizeFileName(rawName) || 'arquivo'
    const mime = mimeHint || blob.type || mimeFromName(name)
    if ((mime.startsWith('text/') || name.endsWith('.txt') || name.endsWith('.md')) && blob.size <= 1024 * 1024) {
      const content = await blob.text()
      return get().mkfile(parentId, name, historicalDate, content)
    }
    const blobId = createId('blob')
    await putStoredBlob(blobId, blob.type ? blob : new Blob([blob], { type: mime }))
    const created = get().mkfile(parentId, name, historicalDate, '')
    if (created) {
      const node = get().nodes[created.id]
      if (node) {
        set({
          nodes: {
            ...get().nodes,
            [created.id]: { ...node, blobId, mime, size: blob.size },
          },
        })
      }
    }
    return created ? get().nodes[created.id] ?? created : undefined
  },
  blobUrl: async (blobId) => {
    const stored = await getStoredBlob(blobId)
    if (stored) return URL.createObjectURL(stored)
    const record = await getRepositories().blobs.get(blobId)
    if (record?.blob) return URL.createObjectURL(record.blob)
    return record?.data ?? null
  },
  readBlob: async (blobId) => {
    const stored = await getStoredBlob(blobId)
    if (stored) return stored
    const record = await getRepositories().blobs.get(blobId)
    if (record?.blob) return record.blob
    if (record?.data) {
      const response = await fetch(record.data)
      return await response.blob()
    }
    return null
  },
}))
