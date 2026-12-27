import { describe, expect, it } from 'vitest'
import { looksLikeDownloadableMedia } from './downloads'

describe('internet media downloads', () => {
  it('recognizes direct photo and music addresses', () => {
    expect(looksLikeDownloadableMedia('https://cdn.example.com/praia.jpg')).toBe(true)
    expect(looksLikeDownloadableMedia('https://cdn.example.com/show.mp3?download=1')).toBe(true)
    expect(looksLikeDownloadableMedia('cdn.example.com/foto.webp')).toBe(true)
  })

  it('ignores ordinary pages', () => {
    expect(looksLikeDownloadableMedia('https://example.com/galeria')).toBe(false)
    expect(looksLikeDownloadableMedia('http://arquivo.local/xp-sp3')).toBe(false)
  })
})
