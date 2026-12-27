import { persistApp } from '../../data/persist'
import { ROOT_IDS } from '../../shared/ids'
import { emptyNode } from './ops'
import { useVfs } from './store'
import type { VfsNode } from '../../shared/types'
import { downloadInternetFile, looksLikeDownloadableFile } from './downloadJobs'

const MEDIA_EXT = /\.(mp3|wav|ogg|png|jpe?g|gif|webp)$/i

export function looksLikeDownloadableMedia(raw: string): boolean {
  try {
    const url = new URL(raw.includes('://') ? raw : `http://${raw}`)
    return MEDIA_EXT.test(url.pathname)
  } catch {
    return false
  }
}

export { looksLikeDownloadableFile }

export function ensureDownloadsFolder(historicalDate: string): string {
  const vfs = useVfs.getState()
  const existing = vfs.nodes[ROOT_IDS.downloads]
  if (existing && !existing.deleted && existing.kind === 'folder') {
    if (existing.parentId !== ROOT_IDS.disk || existing.name !== 'Downloads') {
      useVfs.setState({
        nodes: {
          ...vfs.nodes,
          [ROOT_IDS.downloads]: { ...existing, parentId: ROOT_IDS.disk, name: 'Downloads', deleted: false, system: true },
        },
      })
    }
    return ROOT_IDS.downloads
  }
  if (existing?.deleted) {
    useVfs.getState().restore(ROOT_IDS.downloads)
    return ROOT_IDS.downloads
  }
  const parentId = vfs.nodes[ROOT_IDS.disk] && !vfs.nodes[ROOT_IDS.disk].deleted ? ROOT_IDS.disk : ROOT_IDS.computer
  const folder = emptyNode({
    id: ROOT_IDS.downloads,
    parentId,
    name: 'Downloads',
    kind: 'folder',
    historicalDate,
    system: true,
  })
  useVfs.setState({ nodes: { ...vfs.nodes, [folder.id]: folder } })
  void persistApp()
  return folder.id
}

export async function downloadInternetMedia(raw: string, historicalDate: string, folderId?: string): Promise<VfsNode> {
  return downloadInternetFile(raw, historicalDate, folderId ?? ROOT_IDS.downloads)
}
