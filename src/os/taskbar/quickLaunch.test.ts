import { describe, expect, it } from 'vitest'
import { addQuickLaunchItems, clampQuickLaunchWidth, fitQuickLaunchWidth, quickLaunchVisibleCount, quickLaunchWidthForItems } from './quickLaunch'

describe('quick launch', () => {
  it('keeps the strip inside the allowed width', () => {
    expect(clampQuickLaunchWidth(20)).toBe(52)
    expect(clampQuickLaunchWidth(500)).toBe(420)
    expect(clampQuickLaunchWidth(96.4)).toBe(96)
  })

  it('shows every icon when the strip is wide enough and hides the rest behind overflow', () => {
    expect(quickLaunchVisibleCount(96, 3)).toBe(3)
    expect(quickLaunchVisibleCount(96, 6)).toBeLessThan(6)
    expect(quickLaunchVisibleCount(220, 6)).toBe(6)
  })

  it('adds new items once and grows the strip to fit them', () => {
    expect(addQuickLaunchItems(['browser'], ['browser', 'notepad', 'desk-docs'])).toEqual(['browser', 'notepad', 'desk-docs'])
    expect(quickLaunchWidthForItems(3)).toBeGreaterThanOrEqual(96)
    expect(quickLaunchWidthForItems(8)).toBeGreaterThan(quickLaunchWidthForItems(3))
  })

  it('keeps a wider strip than the icons and still allows shrinking', () => {
    expect(fitQuickLaunchWidth(220, 3)).toBe(220)
    expect(fitQuickLaunchWidth(398, 3)).toBe(398)
    expect(fitQuickLaunchWidth(60, 3)).toBe(60)
    expect(fitQuickLaunchWidth(500, 3)).toBe(420)
  })
})
