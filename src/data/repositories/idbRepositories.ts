import type {
  ClockSnapshot,
  ExperienceSettings,
  GameScore,
  SessionFlags,
  SystemSettings,
  UserProfile,
  VfsNode,
} from '../../shared/types'
import { getDb, KV, type BlobRecord } from '../db'
import type { Repositories } from './types'

export function createIdbRepositories(): Repositories {
  return {
    users: {
      async getAll() {
        return (await getDb()).getAll('users')
      },
      async get(id) {
        return (await getDb()).get('users', id)
      },
      async save(user: UserProfile) {
        await (await getDb()).put('users', user)
      },
      async clear() {
        await (await getDb()).clear('users')
      },
    },
    files: {
      async getAll() {
        return (await getDb()).getAll('files')
      },
      async saveAll(nodes: VfsNode[]) {
        const db = await getDb()
        const tx = db.transaction('files', 'readwrite')
        await tx.store.clear()
        for (const node of nodes) await tx.store.put(node)
        await tx.done
      },
      async put(node: VfsNode) {
        await (await getDb()).put('files', node)
      },
      async delete(id: string) {
        await (await getDb()).delete('files', id)
      },
      async clear() {
        await (await getDb()).clear('files')
      },
    },
    blobs: {
      async get(id: string) {
        return (await getDb()).get('blobs', id)
      },
      async getAll() {
        return (await getDb()).getAll('blobs')
      },
      async put(record: BlobRecord) {
        await (await getDb()).put('blobs', record)
      },
      async delete(id: string) {
        await (await getDb()).delete('blobs', id)
      },
      async clear() {
        await (await getDb()).clear('blobs')
      },
    },
    settings: {
      async getSettings() {
        return (await getDb()).get('kv', KV.settings) as Promise<SystemSettings | undefined>
      },
      async saveSettings(settings: SystemSettings) {
        await (await getDb()).put('kv', settings, KV.settings)
      },
      async getExperience() {
        return (await getDb()).get('kv', KV.experience) as Promise<ExperienceSettings | undefined>
      },
      async saveExperience(experience: ExperienceSettings) {
        await (await getDb()).put('kv', experience, KV.experience)
      },
    },
    clock: {
      async get() {
        return (await getDb()).get('kv', KV.clock) as Promise<ClockSnapshot | undefined>
      },
      async save(clock: ClockSnapshot) {
        await (await getDb()).put('kv', clock, KV.clock)
      },
    },
    session: {
      async get() {
        return (await getDb()).get('kv', KV.session) as Promise<SessionFlags | undefined>
      },
      async save(session: SessionFlags) {
        await (await getDb()).put('kv', session, KV.session)
      },
    },
    scores: {
      async getAll() {
        return (await getDb()).getAll('scores')
      },
      async save(score: GameScore) {
        await (await getDb()).put('scores', score)
      },
      async clear() {
        await (await getDb()).clear('scores')
      },
    },
    async clearAll() {
      const db = await getDb()
      await Promise.all([
        db.clear('kv'),
        db.clear('users'),
        db.clear('files'),
        db.clear('blobs'),
        db.clear('scores'),
      ])
    },
  }
}
