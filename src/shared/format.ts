export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function localeTag(language: 'pt' | 'en' | 'es'): string {
  if (language === 'pt') return 'pt-BR'
  if (language === 'es') return 'es-ES'
  return 'en-US'
}

export function formatClock(date: Date, language: 'pt' | 'en' | 'es'): string {
  return date.toLocaleTimeString(localeTag(language), {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(date: Date, language: 'pt' | 'en' | 'es'): string {
  return date.toLocaleDateString(localeTag(language))
}

export function formatDateTime(date: Date, language: 'pt' | 'en' | 'es'): string {
  return `${formatDate(date, language)} ${formatClock(date, language)}`
}

export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function mimeFromName(name: string): string {
  const lower = name.toLowerCase()
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return 'text/plain'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  if (lower.endsWith('.mp3')) return 'audio/mpeg'
  if (lower.endsWith('.wav')) return 'audio/wav'
  if (lower.endsWith('.ogg')) return 'audio/ogg'
  if (lower.endsWith('.pdf')) return 'application/pdf'
  if (lower.endsWith('.zip')) return 'application/zip'
  if (lower.endsWith('.mp4')) return 'video/mp4'
  if (lower.endsWith('.webm')) return 'video/webm'
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html'
  if (lower.endsWith('.wasm')) return 'application/wasm'
  if (lower.endsWith('.swf')) return 'application/x-shockwave-flash'
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  if (lower.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  if (lower.endsWith('.csv')) return 'text/csv'
  if (lower.endsWith('.rtf')) return 'application/rtf'
  return 'application/octet-stream'
}

export function isPdfMime(mime: string, name = ''): boolean {
  return mime.includes('pdf') || /\.pdf$/i.test(name)
}

export function isVideoMime(mime: string, name = ''): boolean {
  return mime.startsWith('video/') || /\.(mp4|webm|ogv)$/i.test(name)
}

export function isZipName(name: string): boolean {
  return /\.zip$/i.test(name)
}

export function isHtmlMime(mime: string, name = ''): boolean {
  return mime.includes('html') || /\.html?$/i.test(name)
}

export function isImageMime(mime: string, name = ''): boolean {
  return mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp|ico)$/i.test(name)
}

export function isTextMime(mime: string, name = ''): boolean {
  return mime.startsWith('text/') || /\.(txt|md|ini|log)$/i.test(name)
}

export function isAudioMime(mime: string, name = ''): boolean {
  return mime.startsWith('audio/') || /\.(mp3|wav|ogg)$/i.test(name)
}
