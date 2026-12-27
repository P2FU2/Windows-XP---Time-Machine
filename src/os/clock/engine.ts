import type { ClockMode, ClockSnapshot } from '../../shared/types'

export function createClockSnapshot(
  year: number,
  month: number,
  day: number,
  mode: ClockMode,
  accelerateFactor: number,
  now = Date.now(),
): ClockSnapshot {
  const historical = new Date(year, month - 1, day, 10, 0, 0, 0)
  return {
    mode,
    historicalMs: historical.getTime(),
    realAnchorMs: now,
    accelerateFactor: Math.max(1, accelerateFactor),
  }
}

export function readClock(snapshot: ClockSnapshot, now = Date.now()): Date {
  if (snapshot.mode === 'fixed') return new Date(snapshot.historicalMs)
  const elapsed = Math.max(0, now - snapshot.realAnchorMs)
  const factor = snapshot.mode === 'accelerated' ? snapshot.accelerateFactor : 1
  return new Date(snapshot.historicalMs + elapsed * factor)
}

export function rebaseClock(snapshot: ClockSnapshot, now = Date.now()): ClockSnapshot {
  return {
    ...snapshot,
    historicalMs: readClock(snapshot, now).getTime(),
    realAnchorMs: now,
  }
}

export function setClockMode(snapshot: ClockSnapshot, mode: ClockMode, now = Date.now()): ClockSnapshot {
  const current = rebaseClock(snapshot, now)
  return { ...current, mode }
}

export function setAccelerateFactor(snapshot: ClockSnapshot, factor: number, now = Date.now()): ClockSnapshot {
  const current = rebaseClock(snapshot, now)
  return { ...current, accelerateFactor: Math.max(1, factor) }
}

export function setHistoricalDate(
  snapshot: ClockSnapshot,
  year: number,
  month: number,
  day: number,
  hours?: number,
  minutes?: number,
  now = Date.now(),
): ClockSnapshot {
  const current = readClock(snapshot, now)
  const next = new Date(
    year,
    month - 1,
    day,
    hours ?? current.getHours(),
    minutes ?? current.getMinutes(),
    current.getSeconds(),
    0,
  )
  return {
    ...snapshot,
    historicalMs: next.getTime(),
    realAnchorMs: now,
  }
}

export function historicalDateString(snapshot: ClockSnapshot, now = Date.now()): string {
  const date = readClock(snapshot, now)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
