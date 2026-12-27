import { describe, expect, it } from 'vitest'
import { formatBearTime, parseTrackSeconds, remainingBearTime, trackMatchesQuery } from './bearshareUi'

describe('BearShare player times', () => {
  it('formats elapsed time without a leading zero on minutes', () => {
    expect(formatBearTime(65)).toBe('1:05')
    expect(formatBearTime(0)).toBe('0:00')
  })

  it('reads track length and remaining time', () => {
    expect(parseTrackSeconds('4:28')).toBe(268)
    expect(remainingBearTime(65, '4:28')).toBe('3:23')
  })

  it('finds a track by title, artist, album or number', () => {
    const track = { title: 'Piriguete', artist: 'Banda Local', album: 'Festa', trackNumber: 4 }
    expect(trackMatchesQuery(track, 'piri')).toBe(true)
    expect(trackMatchesQuery(track, 'banda')).toBe(true)
    expect(trackMatchesQuery(track, 'festa')).toBe(true)
    expect(trackMatchesQuery(track, '4')).toBe(true)
    expect(trackMatchesQuery(track, 'sertanejo')).toBe(false)
  })
})
