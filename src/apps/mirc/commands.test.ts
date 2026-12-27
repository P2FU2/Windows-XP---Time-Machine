import { describe, expect, it } from 'vitest'
import { normalizeChannel, parseMircInput } from './commands'

describe('mIRC commands', () => {
  it('parses join, nick and plain text', () => {
    expect(normalizeChannel('brasil')).toBe('#brasil')
    expect(parseMircInput('/join brasil')).toEqual({ kind: 'join', channel: '#brasil' })
    expect(parseMircInput('/nick Duda_')).toEqual({ kind: 'nick', nick: 'Duda_' })
    expect(parseMircInput('oi gente')).toEqual({ kind: 'text', text: 'oi gente' })
    expect(parseMircInput('/msg Ana oi')).toEqual({ kind: 'msg', target: 'Ana', text: 'oi' })
  })
})
