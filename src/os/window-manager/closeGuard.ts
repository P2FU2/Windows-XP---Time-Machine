const guards = new Map<string, () => boolean>()

export function setCloseGuard(windowId: string, guard: (() => boolean) | null): void {
  if (!guard) guards.delete(windowId)
  else guards.set(windowId, guard)
}

export function allowClose(windowId: string): boolean {
  const guard = guards.get(windowId)
  if (!guard) return true
  return guard()
}
