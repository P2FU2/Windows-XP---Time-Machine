export type Presence = 'online' | 'busy' | 'away' | 'brb' | 'invisible' | 'offline'
export type ContentKind = 'historical' | 'reconstructed' | 'fictional'

export interface Character {
  id: string
  name: string
  nick: string
  age: number
  city: string
  avatar: string
  interests: string[]
  music: string[]
  games: string[]
  personality: string
  status: Presence
  personalMessage: string
  friends: string[]
  communities: string[]
  memory: string[]
  schedule: 'morning' | 'afternoon' | 'night' | 'weekend'
}

export interface Scrap {
  id: string
  fromId: string
  toId: string
  text: string
  historicalDate: string
}

export interface Testimonial {
  id: string
  fromId: string
  toId: string
  text: string
  approved: boolean
}

export interface CommunityTopic {
  id: string
  title: string
  authorId: string
  body: string
  replies: { authorId: string; body: string }[]
}

export interface Community {
  id: string
  name: string
  category: string
  description: string
  ownerId: string
  members: string[]
  topics: CommunityTopic[]
}

export interface ChatLine {
  id: string
  fromId: string
  toId: string
  text: string
  historicalDate: string
}

export interface MailItem {
  id: string
  folder: 'inbox' | 'sent' | 'drafts' | 'spam' | 'trash'
  from: string
  to: string
  subject: string
  body: string
  read: boolean
  historicalDate: string
  kind: ContentKind
}

export interface TrackMeta {
  id: string
  title: string
  artist: string
  album: string
  genre: string
  year: number
  duration: string
  format: 'MP3' | 'WMA' | 'WAV' | 'OGG'
  size: string
  publishedAt: string
  fileId?: string
  trackNumber?: number
}

export interface HistoryDoc {
  id: string
  title: string
  description: string
  url: string
  publishedAt: string
  category: string
  kind: ContentKind
  keywords: string[]
}

export interface DownloadJob {
  id: string
  trackId: string
  progress: number
  status: 'queued' | 'downloading' | 'paused' | 'done' | 'cancelled'
  speed: string
}

export interface Furniture {
  id: string
  kind: string
  x: number
  y: number
  rot: number
}

export interface Universe {
  characters: Character[]
  friendRequests: { fromId: string; toId: string }[]
  userFriends: string[]
  scraps: Scrap[]
  testimonials: Testimonial[]
  communities: Community[]
  chats: ChatLine[]
  mails: MailItem[]
  tracks: TrackMeta[]
  history: HistoryDoc[]
  library: string[]
  downloads: DownloadJob[]
  coins: number
  furniture: Furniture[]
  pet: { name: string; food: number; energy: number; fun: number; hygiene: number }
  roomVisitors: string[]
}
