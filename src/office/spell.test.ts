import { describe, expect, it } from 'vitest'
import { unknownWords } from './spell'

describe('spell', () => {
  it('flags words outside the dictionary and accepts known Portuguese words', () => {
    expect(unknownWords('Documento da oficina')).toEqual([])
    expect(unknownWords('xyzzypalavra')).toContain('xyzzypalavra')
  })
})
