import { describe, expect, it } from 'vitest'
import { mediaKind } from './media-proxy.ts'

describe('media download filter', () => {
  it('accepts photo and music addresses', () => {
    expect(mediaKind(new URL('https://cdn.example.com/praia.jpg'), 'application/octet-stream')).toBe('image')
    expect(mediaKind(new URL('https://cdn.example.com/foto.PNG'), '')).toBe('image')
    expect(mediaKind(new URL('https://cdn.example.com/show.mp3'), '')).toBe('audio')
    expect(mediaKind(new URL('https://cdn.example.com/stream'), 'audio/mpeg')).toBe('audio')
    expect(mediaKind(new URL('https://cdn.example.com/imagem'), 'image/jpeg')).toBe('image')
  })

  it('rejects pages and other files', () => {
    expect(mediaKind(new URL('https://example.com/galeria'), 'text/html')).toBeNull()
    expect(mediaKind(new URL('https://example.com/clip.mp4'), 'video/mp4')).toBeNull()
    expect(mediaKind(new URL('https://example.com/desenho.svg'), 'image/svg+xml')).toBeNull()
  })
})
