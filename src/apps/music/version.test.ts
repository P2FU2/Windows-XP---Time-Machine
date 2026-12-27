import { describe, expect, it } from 'vitest'
import { bearshareEra, bearshareVersion } from './version'

describe('BearShare versions', () => {
  it('keeps the tab layout until version 8', () => {
    expect(bearshareVersion('2007-06-01')).toBe('BearShare 6.0')
    expect(bearshareEra('2009-05-26')).toBe('classic')
  })

  it('switches to the 8.x navigation pane on the virtual date', () => {
    expect(bearshareVersion('2009-06-16')).toBe('BearShare 8.0')
    expect(bearshareVersion('2009-08-11')).toBe('BearShare 8.1')
    expect(bearshareEra('2009-06-16')).toBe('v8')
  })
})
