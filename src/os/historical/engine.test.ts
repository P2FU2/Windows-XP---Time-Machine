import { describe, expect, it } from 'vitest'
import { filterByDate, isAppAvailable, isOnOrBefore } from './engine'

describe('historical engine', () => {
  it('filters items published after the selected date', () => {
    const items = [
      { id: 1, publishedAt: '2007-05-01' },
      { id: 2, publishedAt: '2009-06-15' },
      { id: 3, publishedAt: '2011-01-01' },
    ]
    expect(filterByDate(items, '2009-06-15').map((item) => item.id)).toEqual([1, 2])
    expect(isOnOrBefore('2010-01-01', '2009-12-31')).toBe(false)
  })

  it('hides future apps when historical fidelity is high', () => {
    expect(isAppAvailable('notepad', '2007-01-01', 'high')).toBe(true)
    expect(isAppAvailable('icq', '2004-01-01', 'high')).toBe(false)
    expect(isAppAvailable('icq', '2004-01-01', 'low')).toBe(true)
  })
})
