import { describe, expect, it } from 'vitest'
import { ROOT_IDS } from '../../shared/ids'
import { useVfs } from './store'
import { importRelativeFiles } from './importDrop'

describe('folder import from the host computer', () => {
  it('recreates nested folders and stores the files', async () => {
    useVfs.getState().load([
      {
        id: ROOT_IDS.downloads,
        parentId: ROOT_IDS.disk,
        name: 'Downloads',
        kind: 'folder',
        mime: 'inode/directory',
        size: 0,
        createdAt: 1,
        modifiedAt: 1,
        historicalDate: '2009-06-15',
        content: '',
        blobId: null,
        targetId: null,
        appId: null,
        deleted: false,
        originalParentId: null,
        desktopX: null,
        desktopY: null,
        system: true,
      },
    ])
    const file = new File([new Uint8Array([1, 2, 3, 4])], 'filme.swf', { type: 'application/x-shockwave-flash' })
    Object.defineProperty(file, 'webkitRelativePath', { value: 'Pacote/docs/filme.swf' })
    const count = await importRelativeFiles(ROOT_IDS.computer, [file], '2009-06-15')
    expect(count).toBe(1)
    const pack = useVfs.getState().children(ROOT_IDS.downloads).find((node) => node.name === 'Pacote')
    expect(pack?.kind).toBe('folder')
    const docs = pack ? useVfs.getState().children(pack.id).find((node) => node.name === 'docs') : undefined
    expect(docs?.kind).toBe('folder')
    const stored = docs ? useVfs.getState().children(docs.id).find((node) => node.name === 'filme.swf') : undefined
    expect(stored?.kind).toBe('file')
  })
})
