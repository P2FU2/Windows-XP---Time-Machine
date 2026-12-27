import { getDb } from '../data/db'
import { getRepositories } from '../data/repositories'
import { useVfs } from '../os/vfs/store'
import { deleteStoredBlob } from './storage'
import type { EmulationGame } from './types'

const USER_GAMES_KEY = 'emu-user-games'

const RETIRED_NAMES = [
  /^bloco-zip$/i,
  /^bloco-importado$/i,
  /^clique autorizado$/i,
  /^clique automatizado$/i,
  /mcdonald/i,
  /need[\s_-]*for[\s_-]*speed/i,
  /needforspeed/i,
]

export function isRetiredGameName(name: string): boolean {
  const trimmed = name.trim()
  const withoutExt = trimmed.replace(/\.[^.]+$/, '')
  return RETIRED_NAMES.some((pattern) => pattern.test(trimmed) || pattern.test(withoutExt))
}

export async function retireNamedGames(): Promise<string[]> {
  const db = await getDb()
  const stored = await db.get('kv', USER_GAMES_KEY)
  const games = Array.isArray(stored) ? (stored as EmulationGame[]) : []
  const retired = games.filter((game) => isRetiredGameName(game.title))
  const kept = games.filter((game) => !isRetiredGameName(game.title))
  if (retired.length > 0) await db.put('kv', kept, USER_GAMES_KEY)

  for (const game of retired) {
    if (game.blobId) await deleteStoredBlob(game.blobId)
    if (game.coverBlobId) await db.delete('blobs', game.coverBlobId)
  }

  const retiredIds = new Set(retired.map((game) => game.id))
  const retiredDesktop = new Set(retired.map((game) => game.desktopId).filter(Boolean))
  const vfs = useVfs.getState()
  const doomed = Object.values(vfs.nodes).filter((node) => {
    if (isRetiredGameName(node.name)) return true
    if (retiredDesktop.has(node.id)) return true
    if (node.content.startsWith('emu:') && retiredIds.has(node.content.slice(4))) return true
    return false
  })

  if (doomed.length === 0 && retired.length === 0) return []

  const repos = getRepositories()
  const next = { ...vfs.nodes }
  for (const node of doomed) {
    await repos.files.delete(node.id)
    delete next[node.id]
  }
  if (doomed.length > 0) vfs.load(Object.values(next))
  return [...retired.map((game) => game.title), ...doomed.map((node) => node.name)]
}
