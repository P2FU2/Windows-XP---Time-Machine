import { persistApp } from '../../data/persist'
import { extractZipEntry, listZipEntriesFromBlob, type ZipEntry } from '../../emulation/zip'
import { mimeFromName } from '../../shared/format'
import { ROOT_IDS } from '../../shared/ids'
import { useVfs } from './store'
import type { VfsNode } from '../../shared/types'

export async function readZipBlob(node: VfsNode): Promise<Blob> {
  if (!node.blobId) throw new Error('Este arquivo compactado não tem conteúdo.')
  const blob = await useVfs.getState().readBlob(node.blobId)
  if (!blob) throw new Error('Não foi possível ler o arquivo compactado.')
  return blob
}

export async function listZipNodeEntries(node: VfsNode): Promise<ZipEntry[]> {
  return listZipEntriesFromBlob(await readZipBlob(node))
}

function entryMatches(entryName: string, selected: string[] | null): boolean {
  if (!selected || selected.length === 0) return true
  return selected.some((name) => entryName === name || entryName.startsWith(name.endsWith('/') ? name : `${name}/`))
}

async function writeEntries(blob: Blob, entries: ZipEntry[], destFolderId: string, historicalDate: string, stripPrefix = ''): Promise<number> {
  let written = 0
  for (const entry of entries) {
    if (!entry.name || entry.name.endsWith('/')) continue
    const relative = stripPrefix && entry.name.startsWith(stripPrefix) ? entry.name.slice(stripPrefix.length) : entry.name
    const parts = relative.split('/').filter(Boolean)
    if (parts.length === 0) continue
    let parentId = destFolderId
    for (const part of parts.slice(0, -1)) {
      const existing = useVfs.getState().children(parentId).find((item) => item.kind === 'folder' && item.name === part)
      parentId = existing?.id ?? useVfs.getState().mkdir(parentId, part, historicalDate)?.id ?? parentId
    }
    const fileName = parts[parts.length - 1]
    if (!fileName) continue
    const extracted = await extractZipEntry(blob, entry.name)
    await useVfs.getState().importBlob(parentId, fileName, extracted, historicalDate, mimeFromName(fileName))
    written += 1
  }
  return written
}

export async function extractZipToFolder(node: VfsNode, historicalDate: string, destParentId?: string, selected?: string[] | null): Promise<string> {
  const blob = await readZipBlob(node)
  const parentId = destParentId || node.parentId || node.id
  const folder = useVfs.getState().mkdir(parentId, node.name.replace(/\.zip$/i, '') || 'Arquivos extraídos', historicalDate)
  if (!folder || folder.kind !== 'folder') throw new Error('Não foi possível criar a pasta de extração.')
  const entries = (await listZipEntriesFromBlob(blob)).filter((entry) => entryMatches(entry.name, selected ?? null))
  await writeEntries(blob, entries, folder.id, historicalDate)
  await persistApp()
  return folder.id
}

export async function extractZipEntryToTemp(node: VfsNode, entryName: string, historicalDate: string): Promise<VfsNode> {
  const blob = await readZipBlob(node)
  const extracted = await extractZipEntry(blob, entryName)
  const fileName = entryName.split('/').filter(Boolean).pop() || 'arquivo'
  const folder = useVfs.getState().mkdir(ROOT_IDS.temp, 'WinRAR', historicalDate)
  const parentId = folder?.id ?? ROOT_IDS.temp
  const created = await useVfs.getState().importBlob(parentId, fileName, extracted, historicalDate, mimeFromName(fileName))
  if (!created) throw new Error('Não foi possível abrir o arquivo compactado.')
  await persistApp()
  return created
}
