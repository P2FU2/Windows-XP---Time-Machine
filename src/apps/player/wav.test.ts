import { describe, expect, it } from 'vitest'
import { formatClock, generateMusicWav, parseClock, wavDurationSeconds, wavPeak } from './wav'
import { VIZ_PRESETS } from './visualizations'
import { DEMO_TRACKS } from './library'

describe('windows media player audio', () => {
  it('writes a playable wav with audible samples', () => {
    const wav = generateMusicWav('wmp-demo-cais', 2)
    const text = String.fromCharCode(...wav.slice(0, 12))
    expect(text.startsWith('RIFF')).toBe(true)
    expect(text.includes('WAVE')).toBe(true)
    expect(wav.byteLength).toBe(44 + 22050 * 2 * 2)
    expect(wavDurationSeconds(wav)).toBeCloseTo(2, 2)
    expect(wavPeak(wav)).toBeGreaterThan(2000)
  })

  it('formats and parses the player clock', () => {
    expect(formatClock(75)).toBe('1:15')
    expect(parseClock('1:15')).toBe(75)
  })

  it('keeps the classic visualization set and demo wav names', () => {
    expect(VIZ_PRESETS.map((item) => item.group)).toEqual(expect.arrayContaining([
      'Blazing Colors',
      'Color Cubes',
      'Pulsing Colors',
      'Trilogy I',
      'Trilogy II',
      'Trilogy III',
      'Picture',
      'Picture II',
      'Psychedelia',
      'Dungeon',
      'Grind',
      'Tunes',
      'T3',
      'Softy II',
      'Winter',
    ]))
    expect(VIZ_PRESETS.some((item) => item.group === 'Bateria' || item.group === 'Alquimia')).toBe(false)
    expect(VIZ_PRESETS.length).toBeGreaterThan(30)
    expect(DEMO_TRACKS).toHaveLength(5)
  })
})
