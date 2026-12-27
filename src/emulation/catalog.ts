import type { EmulationCatalog, EmulationEngineId, EmulationGame } from './types'
import { ENGINE_IDS, familyForEngine, runtimeForEngine } from './types'
import { listUserGames } from './imports'
import { isRetiredGameName } from './retire'
import { applySlotAttachment, listSlotAttachments } from './slots'

export function isEngineId(value: string): value is EmulationEngineId {
  return ENGINE_IDS.includes(value as EmulationEngineId)
}

export function resolveContentUrl(baseUrl: string, content: string): string {
  if (!content) return content
  if (/^(https?:|blob:|data:|\/)/i.test(content)) return content
  return `${baseUrl.replace(/\/$/, '')}/${content.replace(/^\.\//, '')}`
}

export function validateCatalog(raw: unknown): EmulationCatalog {
  if (!raw || typeof raw !== 'object') throw new Error('Catálogo inválido')
  const data = raw as EmulationCatalog
  if (!Array.isArray(data.games) || !Array.isArray(data.engines)) throw new Error('Catálogo sem jogos ou motores')
  const storage = data.storage ?? { mode: 'local' as const, baseUrl: '/emulation/content' }
  if (storage.mode !== 'local' && storage.mode !== 'remote') throw new Error('Armazenamento do catálogo inválido')
  if (!storage.baseUrl) throw new Error('Catálogo sem pasta de conteúdo')
  for (const game of data.games) {
    const needsAttach = Boolean(game.requiresGameFiles || game.requiresAuthorizedUrl)
    if (!game.id || !game.title || !isEngineId(game.engine) || (!game.content && !needsAttach)) {
      throw new Error(`Jogo inválido no catálogo: ${game.id ?? '?'}`)
    }
  }
  return {
    ...data,
    storage,
    games: data.games.map((game) => ({
      ...game,
      platform: game.platform || game.system,
      playable: game.requiresGameFiles || game.requiresAuthorizedUrl ? false : game.playable !== false,
      launchMode: game.launchMode || 'embed',
      family: game.family || familyForEngine(game.engine),
      runtime: game.runtime || runtimeForEngine(game.engine),
      limitations: game.limitations || 'Conteúdo original da simulação, executado pelo motor indicado.',
      content: resolveContentUrl(storage.baseUrl, game.content || ''),
    })),
  }
}

export async function loadBuiltinCatalog(): Promise<EmulationCatalog> {
  const response = await fetch('/emulation/catalog.json')
  if (!response.ok) throw new Error('Catálogo de jogos indisponível')
  return validateCatalog(await response.json())
}

export async function loadLibrary(): Promise<EmulationGame[]> {
  const catalog = await loadBuiltinCatalog()
  const slots = await listSlotAttachments()
  const builtin = catalog.games.map((game) => applySlotAttachment(game, slots[game.id]))
  const user = await listUserGames()
  return [...builtin, ...user].filter((game) => !isRetiredGameName(game.title))
}

export function playerRuntimeUrl(game: EmulationGame): string {
  return `/emulation/runtime/player.html?id=${encodeURIComponent(game.id)}`
}
