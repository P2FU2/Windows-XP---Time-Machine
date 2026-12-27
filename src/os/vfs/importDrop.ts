import { ROOT_IDS } from '../../shared/ids'
import { isAllowedLocalImport, sanitizeFileName } from '../../shared/sanitize'
import { useVfs } from './store'

interface DropEntry {
  isFile: boolean
  isDirectory: boolean
  name: string
  file?: (ok: (file: File) => void, err?: (error: DOMException) => void) => void
  createReader?: () => { readEntries: (ok: (entries: DropEntry[]) => void, err?: (error: DOMException) => void) => void }
}

function destinationFolder(parentId: string): string {
  if (!parentId || parentId === ROOT_IDS.computer || parentId === ROOT_IDS.network || parentId === ROOT_IDS.recycle) {
    return ROOT_IDS.downloads
  }
  const node = useVfs.getState().nodes[parentId]
  if (!node || node.deleted || node.kind !== 'folder') return ROOT_IDS.downloads
  return parentId
}

function ensureFolder(parentId: string, name: string, historicalDate: string): string {
  const clean = sanitizeFileName(name) || 'Pasta'
  const existing = useVfs.getState().children(parentId).find((node) => node.kind === 'folder' && node.name === clean)
  if (existing) return existing.id
  return useVfs.getState().mkdir(parentId, clean, historicalDate)?.id ?? parentId
}

async function importFile(parentId: string, file: File, historicalDate: string): Promise<boolean> {
  if (!isAllowedLocalImport(file)) return false
  const created = await useVfs.getState().importBlob(parentId, file.name, file, historicalDate, file.type)
  return Boolean(created)
}

function readFileEntry(entry: DropEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    if (!entry.file) {
      reject(new Error('Arquivo indisponível'))
      return
    }
    entry.file(resolve, reject)
  })
}

async function readDirectoryEntries(entry: DropEntry): Promise<DropEntry[]> {
  const reader = entry.createReader?.()
  if (!reader) return []
  const all: DropEntry[] = []
  while (true) {
    const batch = await new Promise<DropEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject)
    })
    if (batch.length === 0) break
    all.push(...batch)
  }
  return all
}

async function importEntry(parentId: string, entry: DropEntry, historicalDate: string): Promise<number> {
  if (entry.isFile) {
    const file = await readFileEntry(entry)
    return (await importFile(parentId, file, historicalDate)) ? 1 : 0
  }
  if (!entry.isDirectory) return 0
  const folderId = ensureFolder(parentId, entry.name, historicalDate)
  let count = 0
  for (const child of await readDirectoryEntries(entry)) {
    count += await importEntry(folderId, child, historicalDate)
  }
  return count
}

export async function importRelativeFiles(parentId: string, files: File[], historicalDate: string): Promise<number> {
  const root = destinationFolder(parentId)
  let count = 0
  for (const file of files) {
    const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    const parts = relative.split(/[/\\]/).filter(Boolean)
    const fileName = parts.pop()
    if (!fileName) continue
    let folderId = root
    for (const part of parts) folderId = ensureFolder(folderId, part, historicalDate)
    const named = file.name === fileName ? file : new File([file], fileName, { type: file.type })
    if (await importFile(folderId, named, historicalDate)) count += 1
  }
  return count
}

export async function importDroppedTransfer(parentId: string, dataTransfer: DataTransfer, historicalDate: string): Promise<number> {
  const root = destinationFolder(parentId)
  const items = [...(dataTransfer.items ?? [])]
  const entries = items
    .map((item) => (item.webkitGetAsEntry?.() as DropEntry | null) ?? null)
    .filter((entry): entry is DropEntry => Boolean(entry))
  if (entries.length > 0) {
    let count = 0
    for (const entry of entries) count += await importEntry(root, entry, historicalDate)
    return count
  }
  return importRelativeFiles(root, [...dataTransfer.files], historicalDate)
}
