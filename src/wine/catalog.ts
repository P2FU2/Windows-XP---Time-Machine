import { create } from 'zustand'
import { getDb } from '../data/db'
import { persistApp } from '../data/persist'
import { ROOT_IDS, createId } from '../shared/ids'
import { putStoredBlob } from '../emulation/storage'
import { useClock } from '../os/clock/store'
import { createShortcut, placeLooseDesktopItems } from '../os/vfs/ops'
import { useVfs } from '../os/vfs/store'
import { extractPeIconPng } from './peIcon'
import { wineShortcutContent } from './paths'

export interface WineProgram {
  id: string
  name: string
  exe: string
  folder: string
  uninstall: string | null
  iconBlobId: string | null
  associations: string[]
  installedAt: number
}

interface WineCatalogState {
  programs: WineProgram[]
  baseline: string[]
  loaded: boolean
  load: () => Promise<void>
  setBaseline: (folders: string[]) => Promise<void>
  upsert: (program: WineProgram) => Promise<void>
  remove: (id: string) => Promise<void>
}

const KEY = 'wine-programs'
const BASE_KEY = 'wine-program-baseline'

async function save(programs: WineProgram[]): Promise<void> {
  await (await getDb()).put('kv', programs, KEY)
}

export const useWineCatalog = create<WineCatalogState>((set, get) => ({
  programs: [],
  baseline: [],
  loaded: false,
  load: async () => {
    const db = await getDb()
    const stored = await db.get('kv', KEY)
    const baseline = await db.get('kv', BASE_KEY)
    const programs = Array.isArray(stored) ? (stored as WineProgram[]) : []
    set({
      programs,
      baseline: Array.isArray(baseline) ? (baseline as string[]) : [],
      loaded: true,
    })
    pruneWineShortcuts(programs)
    for (const program of programs) ensureWineShortcuts(program)
  },
  setBaseline: async (folders) => {
    set({ baseline: folders })
    await (await getDb()).put('kv', folders, BASE_KEY)
  },
  upsert: async (program) => {
    const programs = [...get().programs.filter((item) => item.id !== program.id), program]
    set({ programs })
    await save(programs)
  },
  remove: async (id) => {
    const programs = get().programs.filter((item) => item.id !== id)
    set({ programs })
    await save(programs)
  },
}))

export async function iconBlobFromExe(bytes: Uint8Array): Promise<string | null> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const png = await extractPeIconPng(copy.buffer)
  if (!png) return null
  const blobId = createId('blob')
  await putStoredBlob(blobId, png)
  return blobId
}

export function ensureWineShortcuts(program: WineProgram, historicalDate = useClock.getState().currentDateString()): void {
  const content = wineShortcutContent(program.id)
  const places = [ROOT_IDS.desktop, ROOT_IDS.programs]
  for (const parentId of places) {
    const vfs = useVfs.getState()
    if (!vfs.nodes[parentId]) continue
    const existing = Object.values(vfs.nodes).find(
      (node) => node.parentId === parentId && !node.deleted && node.content === content,
    )
    if (existing) {
      if (existing.name !== program.name) vfs.rename(existing.id, program.name)
      if (program.iconBlobId && existing.iconBlobId !== program.iconBlobId) vfs.setIcon(existing.id, program.iconBlobId)
      continue
    }
    const next = placeLooseDesktopItems(
      createShortcut(vfs, parentId, program.name, historicalDate, null, 'wine', {
        content,
        iconBlobId: program.iconBlobId,
      }),
    )
    useVfs.setState({ nodes: next.nodes })
  }
}

export function removeWineShortcuts(programId: string): void {
  const content = wineShortcutContent(programId)
  const vfs = useVfs.getState()
  for (const node of Object.values(vfs.nodes)) {
    if (!node.deleted && node.content === content) vfs.recycle(node.id)
  }
}

export function pruneWineShortcuts(programs: WineProgram[]): void {
  const keep = new Set(programs.map((program) => wineShortcutContent(program.id)))
  const vfs = useVfs.getState()
  for (const node of Object.values(vfs.nodes)) {
    if (!node.deleted && node.content.startsWith('wine:') && !keep.has(node.content)) vfs.recycle(node.id)
  }
}

export async function persistWineCatalog(): Promise<void> {
  await persistApp()
}
