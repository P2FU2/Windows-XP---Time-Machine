export function formatBearTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function parseTrackSeconds(duration: string): number {
  const parts = duration.split(':').map((part) => Number(part))
  if (parts.some((part) => !Number.isFinite(part))) return 0
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  return 0
}

export function remainingBearTime(elapsed: number, duration: string): string {
  const total = parseTrackSeconds(duration)
  if (!total) return duration || '0:00'
  return formatBearTime(Math.max(0, total - elapsed))
}

export const BEARSHARE_USER_KEY = 'itm-bearshare-user'
export const BEARSHARE_FRIENDS_KEY = 'itm-bearshare-friends'
export const BEARSHARE_PLAYLISTS_KEY = 'itm-bearshare-playlists'
export const BEARSHARE_STARS_KEY = 'itm-bearshare-stars'
export const BEARSHARE_RATINGS_KEY = 'itm-bearshare-ratings'

export function readStoredList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function writeStoredList(key: string, items: string[]): void {
  localStorage.setItem(key, JSON.stringify(items))
}

export function readStoredRatings(key = BEARSHARE_RATINGS_KEY): Record<string, number> {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const ratings: Record<string, number> = {}
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      const rating = Number(value)
      if (Number.isFinite(rating) && rating >= 1 && rating <= 5) ratings[id] = Math.round(rating)
    }
    return ratings
  } catch {
    return {}
  }
}

export function writeStoredRatings(ratings: Record<string, number>, key = BEARSHARE_RATINGS_KEY): void {
  localStorage.setItem(key, JSON.stringify(ratings))
}

export function trackMatchesQuery(track: { title: string; artist: string; album: string; trackNumber?: number }, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return `${track.title} ${track.artist} ${track.album} ${track.trackNumber ?? ''}`.toLowerCase().includes(needle)
}
