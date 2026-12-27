import { describe, expect, it } from 'vitest'
import { ROOT_IDS } from '../../shared/ids'
import { createSeedFilesystem } from '../../data/seed/filesystem'
import {
  createFile,
  createFolder,
  emptyRecycle,
  listChildren,
  moveToRecycle,
  pasteClipboard,
  pinAppToDesktop,
  purgeNode,
  renameNode,
  resolvePath,
  restoreNode,
  searchNodes,
  sendToDesktop,
  setClipboard,
  writeFile,
  type FsState,
} from './ops'
import { organizeDesktopIcons } from '../desktop/layout'

function seeded(): FsState {
  const seed = createSeedFilesystem('2009-06-15')
  const nodes: FsState['nodes'] = {}
  for (const node of seed.nodes) nodes[node.id] = node
  return { nodes, clipboard: null }
}

describe('VFS', () => {
  it('creates folders and files under Documents', () => {
    let state = seeded()
    state = createFolder(state, ROOT_IDS.documents, 'Trabalho', '2009-06-15')
    const folder = listChildren(state, ROOT_IDS.documents).find((node) => node.name === 'Trabalho')
    expect(folder).toBeTruthy()
    state = createFile(state, folder!.id, 'nota.txt', '2009-06-15', 'oi')
    expect(listChildren(state, folder!.id)[0]?.content).toBe('oi')
  })

  it('renames, writes, searches and resolves paths', () => {
    let state = seeded()
    state = renameNode(state, 'readme-txt', 'manual.txt')
    state = writeFile(state, 'readme-txt', 'novo texto')
    expect(state.nodes['readme-txt'].name).toBe('manual.txt')
    expect(state.nodes['readme-txt'].content).toBe('novo texto')
    expect(searchNodes(state, 'manual')[0]?.id).toBe('readme-txt')
    expect(resolvePath(state, ROOT_IDS.disk, 'Meus documentos\\manual.txt')?.id).toBe('readme-txt')
    expect(resolvePath(state, ROOT_IDS.disk, 'Meus documentos\\Minhas músicas')?.name).toBe('Minhas músicas')
    expect(state.nodes[ROOT_IDS.pictures].parentId).toBe(ROOT_IDS.documents)
    expect(state.nodes[ROOT_IDS.music].parentId).toBe(ROOT_IDS.documents)
    expect(state.nodes[ROOT_IDS.videos].parentId).toBe(ROOT_IDS.documents)
    expect(state.nodes[ROOT_IDS.downloads].parentId).toBe(ROOT_IDS.disk)
    expect(state.nodes[ROOT_IDS.downloads].name).toBe('Downloads')
    expect(resolvePath(state, ROOT_IDS.disk, 'Downloads')?.id).toBe(ROOT_IDS.downloads)
  })

  it('moves items to recycle, restores and empties', () => {
    let state = seeded()
    state = moveToRecycle(state, 'readme-txt')
    expect(state.nodes['readme-txt'].deleted).toBe(true)
    expect(listChildren(state, ROOT_IDS.recycle, true).some((node) => node.id === 'readme-txt')).toBe(true)
    state = restoreNode(state, 'readme-txt')
    expect(state.nodes['readme-txt'].deleted).toBe(false)
    expect(state.nodes['readme-txt'].parentId).toBe(ROOT_IDS.documents)
    state = moveToRecycle(state, 'readme-txt')
    state = emptyRecycle(state)
    expect(state.nodes['readme-txt']).toBeUndefined()
  })

  it('copies and pastes files', () => {
    let state = seeded()
    state = setClipboard(state, 'copy', ['readme-txt'])
    state = pasteClipboard(state, ROOT_IDS.desktop, '2009-06-15')
    const copies = listChildren(state, ROOT_IDS.desktop).filter((node) => node.name.startsWith('leiame'))
    expect(copies.length).toBeGreaterThan(0)
  })

  it('removes desktop shortcuts, restores them and keeps tombstones from coming back', () => {
    let state = seeded()
    state = moveToRecycle(state, 'desk-nav')
    expect(state.nodes['desk-nav']?.deleted).toBe(true)
    expect(listChildren(state, ROOT_IDS.desktop).some((node) => node.id === 'desk-nav')).toBe(false)
    state = restoreNode(state, 'desk-nav')
    expect(state.nodes['desk-nav']?.parentId).toBe(ROOT_IDS.desktop)
    state = moveToRecycle(state, 'desk-nav')
    state = purgeNode(state, 'desk-nav')
    expect(state.nodes['desk-nav']?.deleted).toBe(true)
    expect(state.nodes['desk-nav']?.parentId).toBeNull()
    expect(moveToRecycle(state, 'desk-recycle').nodes['desk-recycle']?.deleted).toBe(false)
  })

  it('sends items to the desktop and organizes icons by name', () => {
    let state = seeded()
    state = sendToDesktop(state, 'readme-txt', '2009-06-15')
    const shortcut = listChildren(state, ROOT_IDS.desktop).find((node) => node.targetId === 'readme-txt')
    expect(shortcut).toBeTruthy()
    expect(shortcut?.desktopX).not.toBeNull()
    state = pinAppToDesktop(state, 'outlook', 'Outlook Express', '2009-06-15')
    expect(listChildren(state, ROOT_IDS.desktop).some((node) => node.appId === 'outlook')).toBe(true)
    const layout = organizeDesktopIcons(state.nodes, 'name', 1024, 700)
    expect(layout['desk-recycle']).toBeTruthy()
    expect(Object.keys(layout).length).toBeGreaterThan(3)
  })
})
