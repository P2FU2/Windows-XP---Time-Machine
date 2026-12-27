import { describe, expect, it } from 'vitest'
import { extractProjectorSwf, safeTourFileName } from './tour-content.ts'

function fakeHostSwf(): Buffer {
  const body = Buffer.alloc(96, 0)
  body.write('FWS', 0, 'ascii')
  body[3] = 5
  body.writeUInt32LE(body.length, 4)
  body.write('LoadIntroNav intro.swf', 16, 'ascii')
  return body
}

describe('tour content paths', () => {
  it('aceita swf e txt do tour', () => {
    expect(safeTourFileName('intro.swf')).toBe('intro.swf')
    expect(safeTourFileName('tour.swf')).toBe('tour.swf')
    expect(safeTourFileName('Segment1.txt')).toBe('Segment1.txt')
  })

  it('bloqueia executável e caminho relativo', () => {
    expect(safeTourFileName('tour.exe')).toBeNull()
    expect(safeTourFileName('../intro.swf')).toBe('intro.swf')
    expect(safeTourFileName('..\\tour.exe')).toBeNull()
    expect(safeTourFileName('foo/../../secret.swf')).toBe('secret.swf')
  })

  it('extrai o filme host do projetor sem o executável', () => {
    const host = fakeHostSwf()
    const exe = Buffer.concat([Buffer.from('MZ projector stub'), host, Buffer.from('trailer')])
    expect(extractProjectorSwf(exe)?.equals(host)).toBe(true)
    expect(extractProjectorSwf(Buffer.from('MZ only'))).toBeNull()
  })
})
