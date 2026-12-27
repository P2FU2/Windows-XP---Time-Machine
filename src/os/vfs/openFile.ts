import { launchApp } from '../../apps/launch'
import { isHtmlMime } from '../../shared/format'
import type { AppId, VfsNode } from '../../shared/types'
import { appForFile } from './associations'
import { extractZipToFolder } from './extract'
import { useVfs } from './store'

export async function openVfsFile(node: VfsNode, historicalDate: string, appId?: AppId | null): Promise<void> {
  if (node.kind === 'folder') {
    launchApp('explorer', { folderId: node.id })
    return
  }
  if (node.kind === 'shortcut') {
    if (node.content.startsWith('emu:')) {
      launchApp('emu-player', { gameId: node.content.slice(4) })
      return
    }
    if (node.content.startsWith('wine:')) {
      launchApp('wine', { programId: node.content.slice(5), title: node.name })
      return
    }
    if (node.targetId) {
      const target = useVfs.getState().nodes[node.targetId]
      if (target && !target.deleted) {
        await openVfsFile(target, historicalDate)
        return
      }
    }
    if (node.appId) launchApp(node.appId)
    return
  }
  const chosen = appId ?? (await appForFile(node.name, node.mime))
  if (chosen === 'winrar' || (!chosen && /\.zip$/i.test(node.name))) {
    launchApp('winrar', { fileId: node.id, title: `${node.name} - WinRAR` })
    return
  }
  if (chosen === 'explorer' && /\.zip$/i.test(node.name)) {
    const folderId = await extractZipToFolder(node, historicalDate)
    launchApp('explorer', { folderId })
    return
  }
  if (chosen === 'browser' || isHtmlMime(node.mime, node.name)) {
    if (node.blobId) {
      const url = await useVfs.getState().blobUrl(node.blobId)
      if (url) {
        launchApp('browser', { url })
        return
      }
    }
  }
  if (chosen === 'wine' || /\.(exe|msi)$/i.test(node.name)) {
    launchApp('wine', { fileId: node.id, title: node.name })
    return
  }
  if (chosen === 'emu-library') {
    launchApp('emu-library', { fileId: node.id })
    return
  }
  if (chosen === 'flash-player' || /\.swf$/i.test(node.name)) {
    launchApp('flash-player', { fileId: node.id, title: node.name })
    return
  }
  if (chosen) {
    launchApp(chosen, { fileId: node.id })
    return
  }
  launchApp('notepad', { fileId: node.id })
}
