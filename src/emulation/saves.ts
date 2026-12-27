import { getDb } from '../data/db'

export function saveKey(gameId: string): string {
  return `emu-save:${gameId}`
}

export async function loadGameSave(gameId: string): Promise<string | null> {
  const value = await (await getDb()).get('kv', saveKey(gameId))
  return typeof value === 'string' ? value : null
}

export async function storeGameSave(gameId: string, data: string): Promise<void> {
  await (await getDb()).put('kv', data, saveKey(gameId))
}

export async function clearGameSave(gameId: string): Promise<void> {
  await (await getDb()).delete('kv', saveKey(gameId))
}

export async function exportGameSave(gameId: string, title: string): Promise<void> {
  const data = await loadGameSave(gameId)
  if (!data) throw new Error('Este jogo ainda não tem save local')
  const blob = new Blob([data], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${title.replace(/[^\w.-]+/g, '_') || gameId}.sav.txt`
  link.click()
  URL.revokeObjectURL(url)
}

export async function exportAllSaves(): Promise<void> {
  const db = await getDb()
  const keys = await db.getAllKeys('kv')
  const saves: Record<string, string> = {}
  for (const key of keys) {
    if (typeof key === 'string' && key.startsWith('emu-save:')) {
      const value = await db.get('kv', key)
      if (typeof value === 'string') saves[key] = value
    }
  }
  const blob = new Blob([JSON.stringify({ exportedAt: Date.now(), saves }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'saves-jogos.json'
  link.click()
  URL.revokeObjectURL(url)
}
