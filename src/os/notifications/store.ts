import { create } from 'zustand'
import { createId } from '../../shared/ids'
import type { NotificationItem } from '../../shared/types'
import { sounds } from '../../shared/audio'

interface NotifyStore {
  items: NotificationItem[]
  push: (title: string, body: string) => void
  markAllRead: () => void
  clear: () => void
}

export const useNotify = create<NotifyStore>((set, get) => ({
  items: [],
  push: (title, body) => {
    sounds.balloon()
    set({
      items: [{ id: createId('ntf'), title, body, createdAt: Date.now(), read: false }, ...get().items].slice(0, 40),
    })
  },
  markAllRead: () => set({ items: get().items.map((item) => ({ ...item, read: true })) }),
  clear: () => set({ items: [] }),
}))
