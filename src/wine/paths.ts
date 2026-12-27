export const WINE_ROOT = '/gex-wine'
export const WINE_PREFIX = '/pfx'
export const WINE_DRIVE_C = '/pfx/drive_c'
export const WINE_DOWNLOADS = '/pfx/drive_c/users/gex/Downloads'
export const WINE_DESKTOP = '/pfx/drive_c/users/gex/Desktop'
export const WINE_START_MENU = '/pfx/drive_c/users/gex/Start Menu/Programs'
export const WINE_LOADER = '/w64/lib/wine/x86_64-unix/wine'
export const WINE_MSIEXEC = 'C:\\windows\\system32\\msiexec.exe'
export const WINE_STORE = 'itm-wine-v1'
export const WINE_WISP = 'wss://anura.pro/'

export function isWindowsInstaller(name: string): boolean {
  return /\.(exe|msi)$/i.test(name)
}

export function wineDosPath(guestPath: string): string {
  const normalized = guestPath.replace(/\//g, '\\')
  if (/^\\pfx\\drive_c\\/i.test(normalized)) return `C:${normalized.slice('\\pfx\\drive_c'.length)}`
  if (/^C:/i.test(normalized)) return normalized
  return normalized
}

export function guestPathFromDos(dosPath: string): string {
  const trimmed = dosPath.replace(/\//g, '\\')
  if (/^C:\\/i.test(trimmed)) return `${WINE_DRIVE_C}/${trimmed.slice(3).replace(/\\/g, '/')}`
  return trimmed.replace(/\\/g, '/')
}

export function wineShortcutContent(programId: string): string {
  return `wine:${programId}`
}

export function wineSpawnArgv(dosPath: string, args: string[] = []): string[] {
  if (dosPath.toLowerCase().endsWith('.msi')) return [WINE_LOADER, WINE_MSIEXEC, '/i', dosPath, ...args]
  if (/msiexec\.exe$/i.test(dosPath)) return [WINE_LOADER, WINE_MSIEXEC, ...args]
  return [WINE_LOADER, dosPath, ...args]
}

export function programIdFromShortcut(content: string): string | null {
  return content.startsWith('wine:') ? content.slice(5) : null
}
