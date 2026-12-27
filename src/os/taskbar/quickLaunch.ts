export const QUICK_LAUNCH_DEFAULT_WIDTH = 96
export const QUICK_LAUNCH_MIN_WIDTH = 52
export const QUICK_LAUNCH_MAX_WIDTH = 420
export const QUICK_LAUNCH_DEFAULT_ITEMS = ['browser', 'outlook', 'show-desktop']

const GRIP_SPACE = 24
const ICON_SLOT = 24
const CHEVRON_SLOT = 16

export function clampQuickLaunchWidth(width: number): number {
  return Math.max(QUICK_LAUNCH_MIN_WIDTH, Math.min(QUICK_LAUNCH_MAX_WIDTH, Math.round(width)))
}

export function quickLaunchVisibleCount(width: number, itemCount: number): number {
  const inner = Math.max(0, width - GRIP_SPACE)
  if (itemCount * ICON_SLOT <= inner) return itemCount
  return Math.max(0, Math.floor((inner - CHEVRON_SLOT) / ICON_SLOT))
}

export function quickLaunchWidthForItems(itemCount: number): number {
  return clampQuickLaunchWidth(GRIP_SPACE + Math.max(1, itemCount) * ICON_SLOT)
}

export function fitQuickLaunchWidth(saved: number | undefined, itemCount: number): number {
  return clampQuickLaunchWidth(saved ?? quickLaunchWidthForItems(itemCount))
}

export function addQuickLaunchItems(items: string[], nextIds: string[]): string[] {
  const next = [...items]
  for (const id of nextIds) {
    if (!id || next.includes(id)) continue
    next.push(id)
  }
  return next
}
