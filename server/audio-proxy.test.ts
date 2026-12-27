import { describe, expect, it } from 'vitest'
import { isAudioDownload } from './audio-proxy.ts'

describe('audio download filter', () => {
  it('accepts mp3 and wav addresses', () => {
    expect(isAudioDownload(new URL('https://cdn.example.com/show.mp3'), 'application/octet-stream')).toBe(true)
    expect(isAudioDownload(new URL('https://cdn.example.com/tom.wav'), '')).toBe(true)
    expect(isAudioDownload(new URL('https://cdn.example.com/faixa.ogg'), '')).toBe(true)
    expect(isAudioDownload(new URL('https://cdn.example.com/stream'), 'audio/mpeg')).toBe(true)
  })

  it('rejects pages and other media', () => {
    expect(isAudioDownload(new URL('https://example.com/musica'), 'text/html')).toBe(false)
    expect(isAudioDownload(new URL('https://example.com/clip.mp4'), 'video/mp4')).toBe(false)
  })
})
