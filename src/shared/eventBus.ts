type Handler = (payload: unknown) => void

const listeners = new Map<string, Set<Handler>>()

export const eventBus = {
  on(event: string, handler: Handler): () => void {
    const set = listeners.get(event) ?? new Set<Handler>()
    set.add(handler)
    listeners.set(event, set)
    return () => {
      set.delete(handler)
    }
  },
  emit(event: string, payload?: unknown): void {
    const set = listeners.get(event)
    if (!set) return
    for (const handler of set) handler(payload)
  },
}
