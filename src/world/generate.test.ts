import { describe, expect, it } from 'vitest'
import { generateUniverse } from './generate'
import { HistoricalEngine } from '../os/historical/engine'

describe('universe generation', () => {
  it('creates the planned content quotas', () => {
    const universe = generateUniverse('user-local', '2009-06-15')
    expect(universe.characters).toHaveLength(500)
    expect(universe.communities).toHaveLength(150)
    expect(universe.scraps.length).toBeGreaterThanOrEqual(1000)
    expect(universe.tracks).toHaveLength(2000)
    expect(universe.mails.length).toBeGreaterThanOrEqual(100)
  })

  it('hides pages published after the selected date', () => {
    const universe = generateUniverse('user-local', '2007-03-01')
    const visible = HistoricalEngine.filterByDate(universe.history, '2007-03-01')
    expect(visible.some((item) => item.id === 'h1')).toBe(true)
    expect(visible.some((item) => item.id === 'h5')).toBe(false)
  })
})
