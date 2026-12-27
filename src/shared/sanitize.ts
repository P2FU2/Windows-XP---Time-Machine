const INVALID_FILE_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g

export function sanitizeFileName(name: string): string {
  const cleaned = name.replace(INVALID_FILE_CHARS, '').trim().replace(/\s+/g, ' ')
  return cleaned.slice(0, 80)
}

export function sanitizeText(value: string, max = 4000): string {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max)
}

export const ALLOWED_UPLOAD_TYPES = [
  'text/plain',
  'text/markdown',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
]

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
export const MAX_AUDIO_UPLOAD_BYTES = 12 * 1024 * 1024
export const MAX_DOWNLOAD_BYTES = 512 * 1024 * 1024

export function isAllowedUpload(file: File): boolean {
  const lower = file.name.toLowerCase()
  const audio = file.type.startsWith('audio/') || lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.ogg')
  if (file.size > (audio ? MAX_AUDIO_UPLOAD_BYTES : MAX_UPLOAD_BYTES)) return false
  if (ALLOWED_UPLOAD_TYPES.includes(file.type)) return true
  return ['.txt', '.md', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.mp3', '.wav', '.ogg'].some((ext) =>
    lower.endsWith(ext),
  )
}

export function isAllowedLocalImport(file: File): boolean {
  return file.size <= MAX_DOWNLOAD_BYTES
}
