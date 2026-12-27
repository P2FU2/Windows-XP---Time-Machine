import { getRepositories } from '../data/repositories'
import type { GameScore } from '../shared/types'

export async function recordScore(gameId: string, value: number, won: boolean, higherIsBetter = true): Promise<GameScore> {
  const all = await getRepositories().scores.getAll()
  const current = all.find((item) => item.gameId === gameId)
  const best = current
    ? higherIsBetter
      ? Math.max(current.best, value)
      : current.best === 0
        ? value
        : Math.min(current.best, value)
    : value
  const next: GameScore = {
    gameId,
    best,
    plays: (current?.plays ?? 0) + 1,
    wins: (current?.wins ?? 0) + (won ? 1 : 0),
    updatedAt: Date.now(),
  }
  await getRepositories().scores.save(next)
  return next
}

export async function loadScore(gameId: string): Promise<GameScore | undefined> {
  const all = await getRepositories().scores.getAll()
  return all.find((item) => item.gameId === gameId)
}
