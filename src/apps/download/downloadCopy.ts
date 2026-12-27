import type { Language } from '../../shared/types'
import { loc } from '../../shared/i18n'

export function downloadPercent(received: number, total: number): number {
  if (total <= 0) return received > 0 ? 1 : 0
  return Math.max(0, Math.min(100, Math.round((received / total) * 100)))
}

export function formatDownloadSize(bytes: number, language: Language): string {
  const abs = Math.max(0, bytes)
  const unit = abs < 1024 ? 'B' : abs < 1024 * 1024 ? 'KB' : 'MB'
  const value = unit === 'B' ? abs : unit === 'KB' ? abs / 1024 : abs / (1024 * 1024)
  const digits = unit === 'B' || Number.isInteger(value) ? 0 : 1
  const text = value.toFixed(digits)
  return `${language === 'en' ? text : text.replace('.', ',')} ${unit}`
}

export function formatDownloadRate(bytesPerSec: number, language: Language): string {
  if (bytesPerSec <= 0) return loc(language, '0 KB/Seg', '0 KB/sec', '0 KB/s')
  const abs = Math.max(0, bytesPerSec)
  const unit = abs < 1024 ? 'B' : abs < 1024 * 1024 ? 'KB' : 'MB'
  const value = unit === 'B' ? abs : unit === 'KB' ? abs / 1024 : abs / (1024 * 1024)
  const digits = unit === 'B' ? 0 : 2
  const text = value.toFixed(digits)
  const size = `${language === 'en' ? text : text.replace('.', ',')} ${unit}`
  return loc(language, `${size}/Seg`, `${size}/sec`, `${size}/s`)
}

export function formatRemaining(seconds: number, language: Language): string {
  if (!Number.isFinite(seconds) || seconds < 0) return loc(language, 'calculando...', 'estimating...', 'calculando...')
  const whole = Math.max(0, Math.round(seconds))
  if (whole < 60) return loc(language, `${whole} seg`, `${whole} sec`, `${whole} s`)
  const minutes = Math.floor(whole / 60)
  const rest = whole % 60
  if (rest === 0) return loc(language, `${minutes} min`, `${minutes} min`, `${minutes} min`)
  return loc(language, `${minutes} min ${rest} seg`, `${minutes} min ${rest} sec`, `${minutes} min ${rest} s`)
}

export function downloadWindowTitle(language: Language, name: string, percent: number, done: boolean): string {
  if (done) return name
  return loc(language, `${percent}% de ${name}`, `${percent}% of ${name}`, `${percent}% de ${name}`)
}

export function remainingSeconds(received: number, total: number, speed: number): number {
  if (speed <= 0 || total <= received) return total > 0 && received >= total ? 0 : Number.POSITIVE_INFINITY
  return (total - received) / speed
}
