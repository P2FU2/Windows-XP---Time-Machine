import { describe, expect, it } from 'vitest'
import { emptyNode, type FsState } from '../../os/vfs/ops'
import { ROOT_IDS } from '../../shared/ids'
import { cmdPath, formatPrompt, parseArgs } from './commands'

describe('cmd helpers', () => {
  it('parses quoted arguments', () => {
    expect(parseArgs('cd "Meus documentos"')).toEqual(['cd', 'Meus documentos'])
  })

  it('formats the Windows-style prompt path', () => {
    const state: FsState = {
      clipboard: null,
      nodes: {
        [ROOT_IDS.disk]: emptyNode({ id: ROOT_IDS.disk, name: 'Disco local (C:)', kind: 'folder' }),
        music: emptyNode({ id: 'music', parentId: ROOT_IDS.disk, name: 'Músicas', kind: 'folder' }),
      },
    }
    expect(cmdPath(state, ROOT_IDS.disk)).toBe('C:\\')
    expect(cmdPath(state, 'music')).toBe('C:\\Músicas')
    expect(formatPrompt('$P$G', 'C:\\Músicas', new Date('2009-06-15T12:00:00'))).toBe('C:\\Músicas>')
  })
})
