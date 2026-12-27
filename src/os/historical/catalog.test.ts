import { describe, expect, it } from 'vitest'
import {
  browserVersionLabel,
  isRetro7Available,
  messengerVersionLabel,
  osVersionLabel,
  playerVersionLabel,
  socialEra,
} from './catalog'

describe('historical catalog', () => {
  it('keeps Windows 7 unavailable before general availability', () => {
    expect(isRetro7Available('2009-10-21')).toBe(false)
    expect(isRetro7Available('2009-10-22')).toBe(true)
  })

  it('selects browser and messenger versions from the virtual date', () => {
    expect(browserVersionLabel('retro-xp', '2008-06-01')).toContain('Internet Explorer 7')
    expect(browserVersionLabel('retro-xp', '2009-06-01')).toContain('Internet Explorer 8')
    expect(browserVersionLabel('retro-xp', '2011-06-01')).toContain('Internet Explorer 8')
    expect(browserVersionLabel('retro-7', '2011-06-01')).toContain('Internet Explorer 9')
    expect(messengerVersionLabel('retro-xp', '2007-03-01')).toContain('8.1')
    expect(messengerVersionLabel('retro-xp', '2009-06-01')).toContain('2009')
    expect(messengerVersionLabel('retro-7', '2011-06-01')).toContain('2011')
    expect(messengerVersionLabel('retro-xp', '2011-06-01')).toContain('2009')
  })

  it('tracks Orkut-era layout changes and XP service packs', () => {
    expect(socialEra('2007-03-01')).toBe('classic')
    expect(socialEra('2008-01-01')).toBe('2007')
    expect(socialEra('2010-01-01')).toBe('2009')
    expect(osVersionLabel('retro-xp', '2008-05-01')).toContain('SP3')
  })

  it('labels Windows Media Player from the virtual OS', () => {
    expect(playerVersionLabel('retro-xp', '2009-06-15')).toBe('Windows Media Player 9 Series')
    expect(playerVersionLabel('retro-7', '2010-01-01')).toBe('Windows Media Player 12')
  })
})
