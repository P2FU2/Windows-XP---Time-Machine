import { create } from 'zustand'
import { getDb } from '../data/db'
import { createId } from '../shared/ids'
import { AVATARS } from '../data/seed/avatars'
import { generateUniverse, HISTORY_DOCS } from './generate'
import type { ChatLine, DownloadJob, MailItem, Presence, Scrap, TrackMeta, Universe } from './types'

interface WorldStore {
  universe: Universe | null
  load: (userId: string, historicalDate: string) => Promise<void>
  persist: () => Promise<void>
  setStatus: (id: string, status: Presence) => void
  addFriend: (id: string) => void
  acceptRequest: (fromId: string) => void
  rejectRequest: (fromId: string) => void
  addScrap: (scrap: Omit<Scrap, 'id'>) => void
  approveTestimonial: (id: string, approved: boolean) => void
  joinCommunity: (id: string, userId: string) => void
  addTopic: (communityId: string, title: string, body: string, authorId: string) => void
  replyTopic: (communityId: string, topicId: string, authorId: string, body: string) => void
  sendChat: (line: Omit<ChatLine, 'id'>) => void
  sendMail: (mail: Omit<MailItem, 'id'> & { id?: string }) => void
  markMail: (id: string, read: boolean) => void
  moveMail: (id: string, folder: MailItem['folder']) => void
  queueDownload: (trackId: string) => void
  pauseDownload: (id: string) => void
  resumeDownload: (id: string) => void
  cancelDownload: (id: string) => void
  tickDownloads: () => void
  addTrack: (track: TrackMeta) => void
  setTrackFile: (trackId: string, fileId: string) => void
  addCoins: (n: number) => void
  placeFurniture: (kind: string, x: number, y: number) => void
  carePet: (key: 'food' | 'energy' | 'fun' | 'hygiene') => void
  remember: (id: string, note: string) => void
}

async function readUniverse(): Promise<Universe | undefined> {
  return (await getDb()).get('kv', 'universe') as Promise<Universe | undefined>
}

async function writeUniverse(universe: Universe): Promise<void> {
  await (await getDb()).put('kv', universe, 'universe')
}

export const useWorld = create<WorldStore>((set, get) => ({
  universe: null,
  load: async (userId, historicalDate) => {
    const existing = await readUniverse()
    const universe = existing ?? generateUniverse(userId, historicalDate)
    const knownHistory = new Set(universe.history.map((item) => item.id))
    const migrated = {
      ...universe,
      history: [...universe.history, ...HISTORY_DOCS.filter((item) => !knownHistory.has(item.id))],
      characters: universe.characters.map((character, index) => ({
        ...character,
        avatar: character.avatar.startsWith('/avatars/') ? character.avatar : AVATARS[index % AVATARS.length].src,
      })),
    }
    if (
      !existing ||
      migrated.history.length !== universe.history.length ||
      migrated.characters.some((character, index) => character.avatar !== universe.characters[index]?.avatar)
    ) {
      await writeUniverse(migrated)
    }
    set({ universe: migrated })
  },
  persist: async () => {
    const universe = get().universe
    if (universe) await writeUniverse(universe)
  },
  setStatus: (id, status) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, characters: universe.characters.map((c) => (c.id === id ? { ...c, status } : c)) } })
  },
  addFriend: (id) => {
    const universe = get().universe
    if (!universe || universe.userFriends.includes(id)) return
    set({ universe: { ...universe, userFriends: [...universe.userFriends, id] } })
  },
  acceptRequest: (fromId) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        userFriends: universe.userFriends.includes(fromId) ? universe.userFriends : [...universe.userFriends, fromId],
        friendRequests: universe.friendRequests.filter((r) => r.fromId !== fromId),
      },
    })
  },
  rejectRequest: (fromId) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, friendRequests: universe.friendRequests.filter((r) => r.fromId !== fromId) } })
  },
  addScrap: (scrap) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, scraps: [{ ...scrap, id: createId('scrap') }, ...universe.scraps] } })
  },
  approveTestimonial: (id, approved) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        testimonials: approved
          ? universe.testimonials.map((item) => (item.id === id ? { ...item, approved: true } : item))
          : universe.testimonials.filter((item) => item.id !== id),
      },
    })
  },
  joinCommunity: (id, userId) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        communities: universe.communities.map((c) => (c.id === id && !c.members.includes(userId) ? { ...c, members: [...c.members, userId] } : c)),
      },
    })
  },
  addTopic: (communityId, title, body, authorId) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        communities: universe.communities.map((c) =>
          c.id === communityId ? { ...c, topics: [{ id: createId('top'), title, authorId, body, replies: [] }, ...c.topics] } : c,
        ),
      },
    })
  },
  replyTopic: (communityId, topicId, authorId, body) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        communities: universe.communities.map((c) =>
          c.id === communityId
            ? { ...c, topics: c.topics.map((t) => (t.id === topicId ? { ...t, replies: [...t.replies, { authorId, body }] } : t)) }
            : c,
        ),
      },
    })
  },
  sendChat: (line) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, chats: [...universe.chats, { ...line, id: createId('chat') }] } })
  },
  sendMail: (mail) => {
    const universe = get().universe
    if (!universe) return
    const id = mail.id || createId('mail')
    if (universe.mails.some((item) => item.id === id)) return
    set({ universe: { ...universe, mails: [{ ...mail, id }, ...universe.mails] } })
  },
  markMail: (id, read) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, mails: universe.mails.map((m) => (m.id === id ? { ...m, read } : m)) } })
  },
  moveMail: (id, folder) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, mails: universe.mails.map((m) => (m.id === id ? { ...m, folder } : m)) } })
  },
  queueDownload: (trackId) => {
    const universe = get().universe
    if (!universe) return
    if (universe.downloads.some((job) => job.trackId === trackId && job.status !== 'cancelled' && job.status !== 'done')) return
    if (universe.library.includes(trackId)) return
    const active = universe.downloads.filter((job) => job.status === 'downloading').length
    set({
      universe: {
        ...universe,
        downloads: [...universe.downloads, { id: createId('dl'), trackId, progress: 0, status: active >= 2 ? 'queued' : 'downloading', speed: '48 KB/s' }],
      },
    })
  },
  pauseDownload: (id) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        downloads: universe.downloads.map((job) => (job.id === id && job.status === 'downloading' ? { ...job, status: 'paused' } : job)),
      },
    })
  },
  resumeDownload: (id) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        downloads: universe.downloads.map((job) => (job.id === id && (job.status === 'paused' || job.status === 'queued') ? { ...job, status: 'downloading' } : job)),
      },
    })
  },
  cancelDownload: (id) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        downloads: universe.downloads.map((job) => (job.id === id && job.status !== 'done' ? { ...job, status: 'cancelled' } : job)),
      },
    })
  },
  tickDownloads: () => {
    const universe = get().universe
    if (!universe) return
    if (!universe.downloads.some((job) => job.status === 'queued' || job.status === 'downloading')) return
    let slots = 2
    const downloads: DownloadJob[] = universe.downloads.map((job) => {
      if (job.status === 'queued' && slots > 0) {
        slots -= 1
        return { ...job, status: 'downloading' }
      }
      if (job.status !== 'downloading') return job
      slots -= 1
      const progress = Math.min(100, job.progress + 10)
      return { ...job, progress, status: progress >= 100 ? 'done' : 'downloading' }
    })
    const library = [...universe.library]
    for (const job of downloads) {
      if (job.status === 'done' && !library.includes(job.trackId)) library.push(job.trackId)
    }
    set({ universe: { ...universe, downloads, library } })
  },
  addTrack: (track) => {
    const universe = get().universe
    if (!universe) return
    const tracks = universe.tracks.some((item) => item.id === track.id)
      ? universe.tracks.map((item) => (item.id === track.id ? track : item))
      : [...universe.tracks, track]
    const library = universe.library.includes(track.id) ? universe.library : [...universe.library, track.id]
    set({ universe: { ...universe, tracks, library } })
  },
  setTrackFile: (trackId, fileId) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        tracks: universe.tracks.map((track) => (track.id === trackId ? { ...track, fileId } : track)),
      },
    })
  },
  addCoins: (n) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, coins: universe.coins + n } })
  },
  placeFurniture: (kind, x, y) => {
    const universe = get().universe
    if (!universe || universe.coins < 5) return
    set({
      universe: {
        ...universe,
        coins: universe.coins - 5,
        furniture: [...universe.furniture, { id: createId('fur'), kind, x, y, rot: 0 }],
      },
    })
  },
  carePet: (key) => {
    const universe = get().universe
    if (!universe) return
    set({ universe: { ...universe, pet: { ...universe.pet, [key]: Math.min(100, universe.pet[key] + 12) } } })
  },
  remember: (id, note) => {
    const universe = get().universe
    if (!universe) return
    set({
      universe: {
        ...universe,
        characters: universe.characters.map((c) => (c.id === id ? { ...c, memory: [...c.memory, note].slice(-12) } : c)),
      },
    })
  },
}))
