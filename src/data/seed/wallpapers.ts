import type { WallpaperFit } from '../../shared/types'

export interface WallpaperDef {
  id: string
  name: string
  file: string
  css: string
}

function photoWall(file: string): string {
  return `url("/wallpapers/${file}") center / cover no-repeat`
}

export const WALLPAPERS: WallpaperDef[] = [
  { id: 'dunas', name: 'Dunas', file: 'dunas.jpg', css: photoWall('dunas.jpg') },
  { id: 'praia-barco', name: 'Praia com barco', file: 'praia-barco.jpg', css: photoWall('praia-barco.jpg') },
  { id: 'nenufares', name: 'Nenúfares', file: 'nenufares.jpg', css: photoWall('nenufares.jpg') },
  { id: 'outono-estrada', name: 'Estrada no outono', file: 'outono-estrada.jpg', css: photoWall('outono-estrada.jpg') },
  { id: 'floresta-nevada', name: 'Floresta nevada', file: 'floresta-nevada.jpg', css: photoWall('floresta-nevada.jpg') },
  { id: 'praia-dourada', name: 'Praia dourada', file: 'praia-dourada.jpg', css: photoWall('praia-dourada.jpg') },
  { id: 'ilha-tropical', name: 'Ilha tropical', file: 'ilha-tropical.jpg', css: photoWall('ilha-tropical.jpg') },
  { id: 'fachada-discos', name: 'Fachada de discos', file: 'fachada-discos.jpg', css: photoWall('fachada-discos.jpg') },
]

export function wallpaperImage(id: string, custom = ''): string | null {
  if (id === 'none') return null
  if (id === 'custom' && custom) return custom
  const wall = WALLPAPERS.find((item) => item.id === id) ?? WALLPAPERS[0]
  return `/wallpapers/${wall.file}`
}

export function wallpaperStyle(
  id: string,
  custom = '',
  fit: WallpaperFit = 'stretch',
  color = '#3a6ea5',
): { backgroundColor: string; backgroundImage: string; backgroundRepeat: string; backgroundPosition: string; backgroundSize: string } {
  const image = wallpaperImage(id, custom)
  if (!image) {
    return {
      backgroundColor: color,
      backgroundImage: 'none',
      backgroundRepeat: 'no-repeat',
      backgroundPosition: 'center',
      backgroundSize: 'auto',
    }
  }
  return {
    backgroundColor: color,
    backgroundImage: `url("${image}")`,
    backgroundRepeat: fit === 'tile' ? 'repeat' : 'no-repeat',
    backgroundPosition: fit === 'tile' ? 'left top' : 'center',
    backgroundSize: fit === 'stretch' ? 'cover' : 'auto',
  }
}

export function wallpaperCss(id: string): string {
  return WALLPAPERS.find((item) => item.id === id)?.css ?? WALLPAPERS[0].css
}

export function isUploadedWallpaper(id: string): boolean {
  return id === 'none' || id === 'custom' || WALLPAPERS.some((item) => item.id === id)
}
