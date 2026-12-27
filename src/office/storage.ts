import { getDb } from '../data/db'
import { putStoredBlob } from '../emulation/storage'
import { useClock } from '../os/clock/store'
import { useVfs } from '../os/vfs/store'
import { createId, ROOT_IDS } from '../shared/ids'
import type { VfsNode } from '../shared/types'
import type { OfficeDoc, OfficeKind } from './models'

export interface OfficeVersion {
  id: string
  fileId: string
  savedAt: number
  label: string
  content: string
}

const VERSION_PREFIX = 'office-versions:'
const RECOVERY_PREFIX = 'office-recovery:'

export function mimeFor(kind: OfficeKind, name: string): string {
  const lower = name.toLowerCase()
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  if (lower.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  if (lower.endsWith('.csv')) return 'text/csv'
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html'
  if (lower.endsWith('.rtf')) return 'application/rtf'
  if (kind === 'redator') return 'application/x-oficina-redator'
  if (kind === 'planilha') return 'application/x-oficina-planilha'
  if (kind === 'apresentacao') return 'application/x-oficina-apresentacao'
  if (kind === 'caderno') return 'application/x-oficina-caderno'
  return 'application/x-oficina-tabelas'
}

export async function readNodeBlob(node: VfsNode): Promise<Blob | null> {
  if (node.blobId) return useVfs.getState().readBlob(node.blobId)
  if (node.content) return new Blob([node.content], { type: node.mime })
  return null
}

export async function saveOfficeNode(id: string, doc: OfficeDoc, blob: Blob | null, name?: string): Promise<void> {
  const vfs = useVfs.getState()
  const node = vfs.nodes[id]
  if (!node) return
  const content = JSON.stringify(doc)
  let blobId = node.blobId
  if (blob) {
    blobId = blobId ?? createId('blob')
    await putStoredBlob(blobId, blob)
  }
  useVfs.setState({
    nodes: {
      ...vfs.nodes,
      [id]: {
        ...node,
        name: name ?? node.name,
        content,
        blobId,
        mime: mimeFor(doc.kind, name ?? node.name),
        size: blob?.size ?? content.length,
        modifiedAt: Date.now(),
      },
    },
  })
  await rememberVersion(id, content)
  await clearRecovery(id)
}

export function createOfficeFile(parentId: string, name: string, doc: OfficeDoc): VfsNode | undefined {
  const created = useVfs.getState().mkfile(parentId || ROOT_IDS.documents, name, useClock.getState().currentDateString(), JSON.stringify(doc))
  if (!created) return undefined
  const node = useVfs.getState().nodes[created.id]
  if (!node) return created
  useVfs.setState({
    nodes: {
      ...useVfs.getState().nodes,
      [created.id]: { ...node, mime: mimeFor(doc.kind, name), size: node.content.length },
    },
  })
  return useVfs.getState().nodes[created.id]
}

export async function rememberVersion(fileId: string, content: string): Promise<void> {
  const db = await getDb()
  const key = VERSION_PREFIX + fileId
  const current = ((await db.get('kv', key)) as OfficeVersion[] | undefined) ?? []
  const next = [{ id: createId('ver'), fileId, savedAt: Date.now(), label: new Date().toLocaleString('pt-BR'), content }, ...current].slice(0, 30)
  await db.put('kv', next, key)
}

export async function listVersions(fileId: string): Promise<OfficeVersion[]> {
  const stored = await (await getDb()).get('kv', VERSION_PREFIX + fileId)
  return Array.isArray(stored) ? (stored as OfficeVersion[]) : []
}

export async function saveRecovery(fileId: string, content: string): Promise<void> {
  await (await getDb()).put('kv', { fileId, content, savedAt: Date.now() }, RECOVERY_PREFIX + fileId)
}

export async function readRecovery(fileId: string): Promise<string | null> {
  const stored = (await (await getDb()).get('kv', RECOVERY_PREFIX + fileId)) as { content?: string } | undefined
  return stored?.content ?? null
}

export async function clearRecovery(fileId: string): Promise<void> {
  await (await getDb()).delete('kv', RECOVERY_PREFIX + fileId)
}

export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}
