import { describe, expect, it } from 'vitest'
import { looksLikeDownloadableFile } from './downloadJobs'

describe('downloadable internet files', () => {
  it('recognizes media, documents and game packages', () => {
    expect(looksLikeDownloadableFile('https://cdn.example.com/praia.jpg')).toBe(true)
    expect(looksLikeDownloadableFile('https://cdn.example.com/manual.pdf')).toBe(true)
    expect(looksLikeDownloadableFile('https://cdn.example.com/jogo.zip')).toBe(true)
    expect(looksLikeDownloadableFile('https://cdn.example.com/filme.nes')).toBe(true)
    expect(looksLikeDownloadableFile('https://cdn.example.com/setup.exe')).toBe(true)
    expect(looksLikeDownloadableFile('https://cdn.example.com/setup.msi')).toBe(true)
  })

  it('ignores ordinary pages', () => {
    expect(looksLikeDownloadableFile('https://example.com/galeria')).toBe(false)
  })
})
