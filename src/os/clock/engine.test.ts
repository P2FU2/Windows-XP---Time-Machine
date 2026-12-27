import { describe, expect, it } from 'vitest'
import { createClockSnapshot, historicalDateString, readClock, setClockMode } from './engine'

describe('virtual clock', () => {
  it('stays frozen in fixed mode', () => {
    const snap = createClockSnapshot(2009, 6, 15, 'fixed', 1, 1_000)
    const later = readClock(snap, 1_000 + 60_000)
    expect(later.getTime()).toBe(snap.historicalMs)
  })

  it('advances in realtime and accelerated modes', () => {
    const realtime = createClockSnapshot(2009, 6, 15, 'realtime', 1, 1_000)
    expect(readClock(realtime, 6_000).getTime()).toBe(realtime.historicalMs + 5_000)
    const accelerated = createClockSnapshot(2009, 6, 15, 'accelerated', 10, 1_000)
    expect(readClock(accelerated, 2_000).getTime()).toBe(accelerated.historicalMs + 10_000)
  })

  it('rebases when changing mode and keeps the historical date string', () => {
    const snap = createClockSnapshot(2008, 3, 2, 'realtime', 1, 5_000)
    const next = setClockMode(snap, 'fixed', 8_000)
    expect(historicalDateString(next, 20_000)).toBe('2008-03-02')
  })
})
