import { getDb } from '../data/db'

const OPFS_DIR = 'emu-files'

export type BlobStoreKind = 'opfs' | 'idb'

function opfsName(id: string): string {
  return id.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

export function opfsAvailable(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function'
}

async function opfsDirectory(create: boolean): Promise<FileSystemDirectoryHandle | null> {
  if (!opfsAvailable()) return null
  try {
    const root = await navigator.storage.getDirectory()
    return await root.getDirectoryHandle(OPFS_DIR, { create })
  } catch {
    return null
  }
}

export async function putStoredBlob(id: string, blob: Blob): Promise<BlobStoreKind> {
  const dir = await opfsDirectory(true)
  if (dir) {
    try {
      const handle = await dir.getFileHandle(opfsName(id), { create: true })
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
      await (await getDb()).delete('blobs', id)
      return 'opfs'
    } catch {
      /* quota or permission: keep IndexedDB */
    }
  }
  await (await getDb()).put('blobs', { id, blob })
  return 'idb'
}

export async function getStoredBlob(id: string): Promise<Blob | null> {
  const dir = await opfsDirectory(false)
  if (dir) {
    try {
      const handle = await dir.getFileHandle(opfsName(id))
      return await handle.getFile()
    } catch {
      /* fall through to IndexedDB */
    }
  }
  const record = await (await getDb()).get('blobs', id)
  if (record?.blob) return record.blob
  if (record?.data) {
    const comma = record.data.indexOf(',')
    const raw = comma >= 0 ? record.data.slice(comma + 1) : record.data
    const binary = atob(raw)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes])
  }
  return null
}

export async function deleteStoredBlob(id: string): Promise<void> {
  const dir = await opfsDirectory(false)
  if (dir) {
    try {
      await dir.removeEntry(opfsName(id))
    } catch {
      /* missing file */
    }
  }
  await (await getDb()).delete('blobs', id)
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
  if (navigator.storage.persisted && (await navigator.storage.persisted())) return true
  return navigator.storage.persist()
}

export async function storageEstimate(): Promise<{ usage: number; quota: number; persistent: boolean }> {
  const persistent = Boolean(navigator.storage?.persisted && (await navigator.storage.persisted()))
  if (!navigator.storage?.estimate) return { usage: 0, quota: 0, persistent }
  const estimate = await navigator.storage.estimate()
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0, persistent }
}

export async function canStoreBytes(size: number): Promise<boolean> {
  if (size <= 0) return false
  const { usage, quota } = await storageEstimate()
  if (quota > 0 && usage + size > quota * 0.95) return false
  return true
}
