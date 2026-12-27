export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}

export const ROOT_IDS = {
  computer: 'computer',
  disk: 'disk-c',
  documents: 'documents',
  pictures: 'pictures',
  music: 'music',
  bearshare: 'bearshare-lib',
  videos: 'videos',
  downloads: 'downloads',
  desktop: 'desktop',
  programs: 'programs',
  games: 'games',
  temp: 'temp',
  recycle: 'recycle',
  shared: 'shared-docs',
  floppy: 'floppy-a',
  cdrom: 'cdrom-d',
  network: 'network',
} as const
