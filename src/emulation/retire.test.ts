import { describe, expect, it } from 'vitest'
import { isRetiredGameName } from './retire'

describe('retired desktop games', () => {
  it('matches the titles the desktop must drop for good', () => {
    expect(isRetiredGameName('bloco-zip')).toBe(true)
    expect(isRetiredGameName('bloco-importado')).toBe(true)
    expect(isRetiredGameName('Clique autorizado')).toBe(true)
    expect(isRetiredGameName('Clique automatizado')).toBe(true)
    expect(isRetiredGameName('McDonald-s-O-Resgate-dos-Bichos_Win_PT_MDX-Disc-Image')).toBe(true)
    expect(isRetiredGameName('need for speed')).toBe(true)
    expect(isRetiredGameName('Need for Speed')).toBe(true)
  })

  it('keeps the original library titles', () => {
    expect(isRetiredGameName('Clique original')).toBe(false)
    expect(isRetiredGameName('Coleta DOS')).toBe(false)
    expect(isRetiredGameName('NFS Most Wanted')).toBe(false)
    expect(isRetiredGameName('Biblioteca de jogos')).toBe(false)
  })
})
