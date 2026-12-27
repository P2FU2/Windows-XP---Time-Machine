import { describe, expect, it } from 'vitest'
import {
  downloadPercent,
  downloadWindowTitle,
  formatDownloadRate,
  formatDownloadSize,
  formatRemaining,
  remainingSeconds,
} from './downloadCopy'

describe('textos da janela de download', () => {
  it('formata tamanho, taxa e tempo no padrão da captura', () => {
    expect(downloadPercent(50.2 * 1024 * 1024, 118 * 1024 * 1024)).toBe(43)
    expect(formatDownloadSize(50.2 * 1024 * 1024, 'pt')).toBe('50,2 MB')
    expect(formatDownloadSize(118 * 1024 * 1024, 'pt')).toBe('118 MB')
    expect(formatDownloadRate(7.15 * 1024 * 1024, 'pt')).toBe('7,15 MB/Seg')
    expect(formatRemaining(9, 'pt')).toBe('9 seg')
    expect(downloadWindowTitle('pt', 'pacote-exemplo.zip', 48, false)).toBe('48% de pacote-exemplo.zip')
    expect(downloadWindowTitle('en', 'pacote-exemplo.zip', 48, false)).toBe('48% of pacote-exemplo.zip')
    expect(remainingSeconds(50, 100, 10)).toBe(5)
  })
})
