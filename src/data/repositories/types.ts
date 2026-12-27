import type {
  ClockSnapshot,
  ExperienceSettings,
  GameScore,
  SessionFlags,
  SystemSettings,
  UserProfile,
  VfsNode,
} from '../../shared/types'
import type { BlobRecord } from '../db'

export interface UserRepository {
  getAll(): Promise<UserProfile[]>
  get(id: string): Promise<UserProfile | undefined>
  save(user: UserProfile): Promise<void>
  clear(): Promise<void>
}

export interface FileRepository {
  getAll(): Promise<VfsNode[]>
  saveAll(nodes: VfsNode[]): Promise<void>
  put(node: VfsNode): Promise<void>
  delete(id: string): Promise<void>
  clear(): Promise<void>
}

export interface BlobRepository {
  get(id: string): Promise<BlobRecord | undefined>
  getAll(): Promise<BlobRecord[]>
  put(record: BlobRecord): Promise<void>
  delete(id: string): Promise<void>
  clear(): Promise<void>
}

export interface SettingsRepository {
  getSettings(): Promise<SystemSettings | undefined>
  saveSettings(settings: SystemSettings): Promise<void>
  getExperience(): Promise<ExperienceSettings | undefined>
  saveExperience(experience: ExperienceSettings): Promise<void>
}

export interface ClockRepository {
  get(): Promise<ClockSnapshot | undefined>
  save(clock: ClockSnapshot): Promise<void>
}

export interface SessionRepository {
  get(): Promise<SessionFlags | undefined>
  save(session: SessionFlags): Promise<void>
}

export interface ScoreRepository {
  getAll(): Promise<GameScore[]>
  save(score: GameScore): Promise<void>
  clear(): Promise<void>
}

export interface Repositories {
  users: UserRepository
  files: FileRepository
  blobs: BlobRepository
  settings: SettingsRepository
  clock: ClockRepository
  session: SessionRepository
  scores: ScoreRepository
  clearAll(): Promise<void>
}
