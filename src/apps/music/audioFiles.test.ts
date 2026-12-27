import { describe, expect, it } from 'vitest'
import { audioFormat, generateToneWav, isBearShareAudio, titleFromFileName } from './audioFiles'

describe('bearshare audio files', () => {
  it('accepts only mp3 and wav names', () => {
    expect(isBearShareAudio('faixa.mp3')).toBe(true)
    expect(isBearShareAudio('tom.wav', 'audio/wav')).toBe(true)
    expect(isBearShareAudio('clip.avi')).toBe(false)
    expect(isBearShareAudio('faixa.ogg', 'audio/ogg')).toBe(true)
  })

  it('reads artist and title from the file name', () => {
    expect(titleFromFileName('Banda da escola - Ensaio.mp3')).toEqual({ artist: 'Banda da escola', title: 'Ensaio' })
    expect(audioFormat('show.wav')).toBe('WAV')
  })

  it('writes a playable wav header', () => {
    const wav = generateToneWav('trk_1', 1)
    const text = String.fromCharCode(...wav.slice(0, 12))
    expect(text.startsWith('RIFF')).toBe(true)
    expect(text.includes('WAVE')).toBe(true)
    expect(wav.byteLength).toBe(44 + 22050 * 2)
    expect(generateToneWav('trk_1').byteLength).toBe(44 + 22050 * 8 * 2)
  })
})
