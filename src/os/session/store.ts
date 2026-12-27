import { create } from 'zustand'
import { DEFAULT_EXPERIENCE, DEFAULT_SESSION, DEFAULT_SETTINGS, createDefaultUser } from '../../data/seed/defaults'
import type {
  AppId,
  ExperienceSettings,
  PowerState,
  SessionFlags,
  SystemSettings,
  UserProfile,
} from '../../shared/types'

interface SessionStore {
  hydrated: boolean
  setupComplete: boolean
  power: PowerState
  user: UserProfile
  settings: SystemSettings
  experience: ExperienceSettings
  startMenuOpen: boolean
  notifyOpen: boolean
  calendarOpen: boolean
  volumeOpen: boolean
  altTabOpen: boolean
  screensaverOn: boolean
  bootMessage: string
  recentApps: AppId[]
  setHydrated: (value: boolean) => void
  setPower: (power: PowerState) => void
  setUser: (user: UserProfile) => void
  patchUser: (patch: Partial<UserProfile>) => void
  setSettings: (settings: SystemSettings) => void
  patchSettings: (patch: Partial<SystemSettings>) => void
  setExperience: (experience: ExperienceSettings) => void
  patchExperience: (patch: Partial<ExperienceSettings>) => void
  completeSetup: () => void
  setStartMenuOpen: (value: boolean) => void
  setNotifyOpen: (value: boolean) => void
  setCalendarOpen: (value: boolean) => void
  setVolumeOpen: (value: boolean) => void
  setAltTabOpen: (value: boolean) => void
  setScreensaverOn: (value: boolean) => void
  noteAppLaunch: (id: AppId) => void
  sessionFlags: () => SessionFlags
}

export const useSession = create<SessionStore>((set, get) => ({
  hydrated: false,
  setupComplete: DEFAULT_SESSION.setupComplete,
  power: 'off',
  user: createDefaultUser(),
  settings: DEFAULT_SETTINGS,
  experience: DEFAULT_EXPERIENCE,
  startMenuOpen: false,
  notifyOpen: false,
  calendarOpen: false,
  volumeOpen: false,
  altTabOpen: false,
  screensaverOn: false,
  bootMessage: '',
  recentApps: [],
  setHydrated: (hydrated) => set({ hydrated }),
  setPower: (power) => set({ power, startMenuOpen: false }),
  setUser: (user) => set({ user }),
  patchUser: (patch) => set({ user: { ...get().user, ...patch } }),
  setSettings: (settings) => set({ settings }),
  patchSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
  setExperience: (experience) => set({ experience }),
  patchExperience: (patch) => set({ experience: { ...get().experience, ...patch } }),
  completeSetup: () => set({ setupComplete: true, power: 'booting' }),
  setStartMenuOpen: (startMenuOpen) => set({ startMenuOpen }),
  setNotifyOpen: (notifyOpen) => set({ notifyOpen }),
  setCalendarOpen: (calendarOpen) => set({ calendarOpen }),
  setVolumeOpen: (volumeOpen) => set({ volumeOpen }),
  setAltTabOpen: (altTabOpen) => set({ altTabOpen }),
  setScreensaverOn: (screensaverOn) => set({ screensaverOn }),
  noteAppLaunch: (id) =>
    set({
      recentApps: [id, ...get().recentApps.filter((item) => item !== id)].slice(0, 8),
    }),
  sessionFlags: () => ({
    setupComplete: get().setupComplete,
    power: get().power === 'booting' || get().power === 'shutting-down' || get().power === 'restarting' ? 'desktop' : get().power,
    currentUserId: get().user.id,
  }),
}))
