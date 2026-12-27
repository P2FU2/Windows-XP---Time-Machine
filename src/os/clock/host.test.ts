import { describe, expect, it } from 'vitest'
import { formatClock } from '../../shared/format'
import { hostClockDate } from './host'

describe('host clock', () => {
  it('follows the computer clock of whoever is using the machine', () => {
    const stamp = Date.UTC(2026, 11, 26, 1, 57, 0)
    const host = hostClockDate(stamp)
    expect(host.getTime()).toBe(stamp)
    expect(formatClock(host, 'pt')).toMatch(/\d{2}:\d{2}/)
  })
})
