import type { ExperienceSettings, SessionFlags, SystemSettings, UserProfile } from '../../shared/types'
import { AVATARS } from './avatars'

export const DEFAULT_EXPERIENCE: ExperienceSettings = {
  virtualFriends: 24,
  messageFrequency: 'medium',
  networkActivity: 'medium',
  timeSpeed: 1,
  internetSpeed: '1m',
  sounds: true,
  language: 'pt',
  historicalFidelity: 'high',
  allowModernWeb: false,
  browserModel: 'auto',
  showBrowserBar: false,
  quickLaunchWidth: 96,
  quickLaunchItems: ['browser', 'outlook', 'show-desktop'],
}

export const DEFAULT_SETTINGS: SystemSettings = {
  os: 'retro-xp',
  wallpaperId: 'dunas',
  wallpaperCustom: '',
  wallpaperFit: 'stretch',
  desktopColor: '#3a6ea5',
  hiddenDesktopIds: [],
  themeId: 'xp-aurora',
  windowColor: '#0054e3',
  windowStyle: 'xp',
  fontSize: 'normal',
  transparency: 0.72,
  virtualResolution: 'native',
  screensaver: true,
  screensaverIdleMs: 120000,
  volume: 0.7,
  cursor: 'default',
  language: 'pt',
  taskbarLocked: false,
  taskbarAutoHide: false,
  taskbarAlwaysOnTop: true,
  taskbarGroupButtons: true,
  taskbarShowQuickLaunch: true,
  taskbarShowClock: true,
  taskbarHideInactiveIcons: true,
  showLanguageBar: false,
}

export const DEFAULT_SESSION: SessionFlags = {
  setupComplete: false,
  power: 'off',
  currentUserId: null,
}

export function createDefaultUser(): UserProfile {
  return {
    id: 'user-local',
    name: '',
    username: '',
    nickname: '',
    birthDate: '',
    location: 'São Paulo',
    avatar: AVATARS[0].src,
    interests: [],
    musicPrefs: [],
    favoriteGames: [],
    personality: 'Curioso',
  }
}
