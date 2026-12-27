import type { OsFlavor } from '../../shared/types'

export interface ThemeDef {
  id: string
  name: string
  os: OsFlavor
  windowColor: string
  wallpaperId: string
  titleFrom: string
  titleTo: string
  inactiveFrom: string
  inactiveTo: string
  face: string
}

export const THEMES: ThemeDef[] = [
  { id: 'xp-aurora', name: 'Aurora', os: 'retro-xp', windowColor: '#0054e3', wallpaperId: 'dunas', titleFrom: '#0a5aee', titleTo: '#0054e3', inactiveFrom: '#9db9eb', inactiveTo: '#6b86c9', face: '#ece9d8' },
  { id: 'xp-oliva', name: 'Oliva', os: 'retro-xp', windowColor: '#6b7c3a', wallpaperId: 'outono-estrada', titleFrom: '#9bb36a', titleTo: '#6b7c3a', inactiveFrom: '#c5d0a4', inactiveTo: '#8a9a62', face: '#ece9d8' },
  { id: 'xp-prata', name: 'Prata', os: 'retro-xp', windowColor: '#6d7b8d', wallpaperId: 'floresta-nevada', titleFrom: '#c5ced8', titleTo: '#8b97a6', inactiveFrom: '#d8dee4', inactiveTo: '#a8b2bc', face: '#f0f0f0' },
  { id: 'xp-classico', name: 'Clássico', os: 'retro-xp', windowColor: '#0a246a', wallpaperId: 'none', titleFrom: '#0a246a', titleTo: '#0a246a', inactiveFrom: '#808080', inactiveTo: '#808080', face: '#d4d0c8' },
  { id: 'seven-ceu', name: 'Céu', os: 'retro-7', windowColor: '#4a90c8', wallpaperId: 'praia-barco', titleFrom: '#6ca6d4', titleTo: '#4a90c8', inactiveFrom: '#b7d0e4', inactiveTo: '#7aa4c4', face: '#f3f6fb' },
  { id: 'seven-grafite', name: 'Grafite', os: 'retro-7', windowColor: '#3d4a5c', wallpaperId: 'fachada-discos', titleFrom: '#5a6878', titleTo: '#3d4a5c', inactiveFrom: '#8a96a4', inactiveTo: '#5c6874', face: '#e8edf2' },
  { id: 'seven-basico', name: 'Básico', os: 'retro-7', windowColor: '#2f6fad', wallpaperId: 'ilha-tropical', titleFrom: '#4a86c0', titleTo: '#2f6fad', inactiveFrom: '#9bb8d4', inactiveTo: '#6a90b4', face: '#f3f6fb' },
  { id: 'seven-ambar', name: 'Âmbar', os: 'retro-7', windowColor: '#b06a2b', wallpaperId: 'praia-dourada', titleFrom: '#d08a45', titleTo: '#b06a2b', inactiveFrom: '#e0c09a', inactiveTo: '#c49262', face: '#f7f1e8' },
  { id: 'xp-rosa', name: 'Rosa antigo', os: 'retro-xp', windowColor: '#a14d78', wallpaperId: 'nenufares', titleFrom: '#c46a96', titleTo: '#a14d78', inactiveFrom: '#ddb0c6', inactiveTo: '#b87898', face: '#f4e8ee' },
  { id: 'seven-musgo', name: 'Musgo', os: 'retro-7', windowColor: '#3f6b4f', wallpaperId: 'nenufares', titleFrom: '#5a8a68', titleTo: '#3f6b4f', inactiveFrom: '#a4c0ae', inactiveTo: '#6a9078', face: '#eef3ee' },
]

export function themeById(id: string): ThemeDef {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}
