import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type {
  ClockSnapshot,
  ExperienceSettings,
  GameScore,
  SessionFlags,
  SystemSettings,
  UserProfile,
  VfsNode,
} from '../shared/types'

export interface BlobRecord {
  id: string
  data?: string
  blob?: Blob
}

interface TimeMachineDb extends DBSchema {
  kv: {
    key: string
    value: unknown
  }
  users: {
    key: string
    value: UserProfile
  }
  files: {
    key: string
    value: VfsNode
  }
  blobs: {
    key: string
    value: BlobRecord
  }
  scores: {
    key: string
    value: GameScore
  }
}

const DB_NAME = 'internet-time-machine'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<TimeMachineDb>> | null = null

export function getDb(): Promise<IDBPDatabase<TimeMachineDb>> {
  if (!dbPromise) {
    dbPromise = openDB<TimeMachineDb>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('kv')
        db.createObjectStore('users', { keyPath: 'id' })
        db.createObjectStore('files', { keyPath: 'id' })
        db.createObjectStore('blobs', { keyPath: 'id' })
        db.createObjectStore('scores', { keyPath: 'gameId' })
      },
    })
  }
  return dbPromise
}

export async function resetDbConnection(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise
    db.close()
    dbPromise = null
  }
}

export const KV = {
  session: 'session',
  settings: 'settings',
  experience: 'experience',
  clock: 'clock',
  desktopIcons: 'desktopIcons',
} as const

export type { ClockSnapshot, ExperienceSettings, SessionFlags, SystemSettings }
