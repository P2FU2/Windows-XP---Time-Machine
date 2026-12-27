import { create } from 'zustand'
import type { ClockMode, ClockSnapshot } from '../../shared/types'
import {
  createClockSnapshot,
  historicalDateString,
  readClock,
  rebaseClock,
  setAccelerateFactor,
  setClockMode,
  setHistoricalDate,
} from './engine'

interface ClockStore {
  snapshot: ClockSnapshot
  nowMs: number
  setSnapshot: (snapshot: ClockSnapshot) => void
  tick: () => void
  initFromSetup: (year: number, month: number, day: number, mode: ClockMode, factor: number) => void
  setMode: (mode: ClockMode) => void
  setFactor: (factor: number) => void
  setDate: (year: number, month: number, day: number, hours?: number, minutes?: number) => void
  currentDate: () => Date
  currentDateString: () => string
}

export const useClock = create<ClockStore>((set, get) => ({
  snapshot: createClockSnapshot(2009, 6, 15, 'realtime', 1),
  nowMs: Date.now(),
  setSnapshot: (snapshot) => set({ snapshot, nowMs: Date.now() }),
  tick: () => set({ nowMs: Date.now() }),
  initFromSetup: (year, month, day, mode, factor) =>
    set({ snapshot: createClockSnapshot(year, month, day, mode, factor), nowMs: Date.now() }),
  setMode: (mode) => set({ snapshot: setClockMode(get().snapshot, mode), nowMs: Date.now() }),
  setFactor: (factor) => set({ snapshot: setAccelerateFactor(get().snapshot, factor), nowMs: Date.now() }),
  setDate: (year, month, day, hours, minutes) =>
    set({ snapshot: setHistoricalDate(get().snapshot, year, month, day, hours, minutes), nowMs: Date.now() }),
  currentDate: () => readClock(get().snapshot, get().nowMs),
  currentDateString: () => historicalDateString(get().snapshot, get().nowMs),
}))

export function persistableClock(): ClockSnapshot {
  return rebaseClock(useClock.getState().snapshot)
}
