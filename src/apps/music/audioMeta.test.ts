import { describe, expect, it } from 'vitest'
import { applyAudioTags, durationLabel, readAudioTags } from './audioMeta'

function synchsafe(value: number): number[] {
  return [(value >> 21) & 0x7f, (value >> 14) & 0x7f, (value >> 7) & 0x7f, value & 0x7f]
}

function id3Frame(id: string, text: string): number[] {
  const payload = [3, ...new TextEncoder().encode(text)]
  return [...id.split('').map((char) => char.charCodeAt(0)), ...[(payload.length >> 24) & 0xff, (payload.length >> 16) & 0xff, (payload.length >> 8) & 0xff, payload.length & 0xff], 0, 0, ...payload]
}

function id3v2File(): Uint8Array {
  const frames = [...id3Frame('TIT2', 'Piriguete'), ...id3Frame('TPE1', 'Banda Local'), ...id3Frame('TALB', 'Festa'), ...id3Frame('TRCK', '4')]
  return new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, ...synchsafe(frames.length), ...frames, 0xff, 0xfb, 0x90, 0x00])
}

function wavWithInfo(): Uint8Array {
  const write = (view: DataView, offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }
  const infoItems = [
    ['INAM', 'Piriguete'],
    ['IART', 'Banda Local'],
    ['IPRD', 'Festa'],
    ['ITRK', '4'],
  ] as const
  const infoBody = infoItems.reduce((sum, [, value]) => sum + 8 + value.length + (value.length % 2), 4)
  const dataSize = 22050 * 2
  const buffer = new ArrayBuffer(12 + 24 + 8 + infoBody + 8 + dataSize)
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  write(view, 0, 'RIFF')
  view.setUint32(4, buffer.byteLength - 8, true)
  write(view, 8, 'WAVE')
  write(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 22050, true)
  view.setUint32(28, 44100, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(view, 36, 'LIST')
  view.setUint32(40, infoBody, true)
  write(view, 44, 'INFO')
  let offset = 48
  for (const [key, value] of infoItems) {
    write(view, offset, key)
    view.setUint32(offset + 4, value.length, true)
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + 8 + i, value.charCodeAt(i))
    offset += 8 + value.length + (value.length % 2)
  }
  write(view, offset, 'data')
  view.setUint32(offset + 4, dataSize, true)
  return bytes
}

describe('audio metadata', () => {
  it('reads ID3v2 title, artist, album and track', () => {
    expect(readAudioTags(id3v2File(), 'faixa.mp3')).toMatchObject({
      title: 'Piriguete',
      artist: 'Banda Local',
      album: 'Festa',
      trackNumber: 4,
    })
  })

  it('reads WAV INFO tags and duration', () => {
    const tags = readAudioTags(wavWithInfo(), 'Piriguete.wav')
    expect(tags).toMatchObject({ title: 'Piriguete', artist: 'Banda Local', album: 'Festa', trackNumber: 4 })
    expect(tags.durationSeconds).toBe(1)
    expect(durationLabel(tags.durationSeconds ?? 0)).toBe('0:01')
  })

  it('fills placeholder library fields from tags', () => {
    const next = applyAudioTags(
      { title: 'arquivo', artist: 'Arquivo local', album: 'BearShare', genre: 'Local', year: 2009, duration: '0:00' },
      { title: 'Piriguete', artist: 'Banda Local', album: 'Festa', trackNumber: 4, durationSeconds: 268 },
      { title: 'arquivo', artist: 'Arquivo local' },
    )
    expect(next).toMatchObject({ title: 'Piriguete', artist: 'Banda Local', album: 'Festa', trackNumber: 4, duration: '4:28' })
  })
})
