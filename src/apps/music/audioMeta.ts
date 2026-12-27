export interface AudioTags {
  title?: string
  artist?: string
  album?: string
  genre?: string
  year?: number
  trackNumber?: number
  durationSeconds?: number
}

const ID3_GENRES = [
  'Blues',
  'Classic Rock',
  'Country',
  'Dance',
  'Disco',
  'Funk',
  'Grunge',
  'Hip-Hop',
  'Jazz',
  'Metal',
  'New Age',
  'Oldies',
  'Other',
  'Pop',
  'R&B',
  'Rap',
  'Reggae',
  'Rock',
  'Techno',
  'Industrial',
  'Alternative',
  'Ska',
  'Death Metal',
  'Pranks',
  'Soundtrack',
  'Euro-Techno',
  'Ambient',
  'Trip-Hop',
  'Vocal',
  'Jazz+Funk',
  'Fusion',
  'Trance',
  'Classical',
  'Instrumental',
  'Acid',
  'House',
  'Game',
  'Sound Clip',
  'Gospel',
  'Noise',
  'AlternRock',
  'Bass',
  'Soul',
  'Punk',
  'Space',
  'Meditative',
  'Instrumental Pop',
  'Instrumental Rock',
  'Ethnic',
  'Gothic',
  'Darkwave',
  'Techno-Industrial',
  'Electronic',
  'Pop-Folk',
  'Eurodance',
  'Dream',
  'Southern Rock',
  'Comedy',
  'Cult',
  'Gangsta',
  'Top 40',
  'Christian Rap',
  'Pop/Funk',
  'Jungle',
  'Native American',
  'Cabaret',
  'New Wave',
  'Psychadelic',
  'Rave',
  'Showtunes',
  'Trailer',
  'Lo-Fi',
  'Tribal',
  'Acid Punk',
  'Acid Jazz',
  'Polka',
  'Retro',
  'Musical',
  'Rock & Roll',
  'Hard Rock',
]

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let text = ''
  for (let i = 0; i < length && start + i < bytes.length; i += 1) text += String.fromCharCode(bytes[start + i] ?? 0)
  return text
}

function synchsafe(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 21) | ((bytes[offset + 1] ?? 0) << 14) | ((bytes[offset + 2] ?? 0) << 7) | (bytes[offset + 3] ?? 0)
}

function u32be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 24) | ((bytes[offset + 1] ?? 0) << 16) | ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0)
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8) | ((bytes[offset + 2] ?? 0) << 16) | ((bytes[offset + 3] ?? 0) << 24)
}

function u16le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  if (!bytes.length) return ''
  if (encoding === 1 || encoding === 2) {
    const even = bytes.byteLength - (bytes.byteLength % 2)
    const view = new DataView(bytes.buffer, bytes.byteOffset, even)
    let little = encoding === 1
    let start = 0
    if (encoding === 1 && even >= 2) {
      const bom = view.getUint16(0, false)
      if (bom === 0xfeff) {
        little = false
        start = 2
      } else if (bom === 0xfffe) {
        little = true
        start = 2
      }
    }
    let text = ''
    for (let i = start; i + 1 < even; i += 2) {
      const code = view.getUint16(i, little)
      if (code === 0) break
      text += String.fromCharCode(code)
    }
    return text.trim()
  }
  const slice = encoding === 3 ? bytes : bytes
  try {
    const decoded = new TextDecoder(encoding === 3 ? 'utf-8' : 'iso-8859-1').decode(slice)
    return decoded.replace(/\0+$/g, '').trim()
  } catch {
    return ascii(bytes, 0, bytes.length).replace(/\0+$/g, '').trim()
  }
}

function latinField(bytes: Uint8Array, start: number, length: number): string {
  const slice = bytes.subarray(start, start + length)
  return decodeText(slice, 0)
}

function parseTrackNumber(value: string | undefined): number | undefined {
  if (!value) return undefined
  const match = /^(\d+)/.exec(value.trim())
  if (!match) return undefined
  const number = Number(match[1])
  return Number.isFinite(number) && number > 0 ? number : undefined
}

function parseYear(value: string | undefined): number | undefined {
  if (!value) return undefined
  const match = /(\d{4})/.exec(value)
  if (!match) return undefined
  const year = Number(match[1])
  return year >= 1900 && year <= 2100 ? year : undefined
}

function cleanGenre(value: string | undefined): string | undefined {
  if (!value) return undefined
  const numeric = /^\(?(\d+)\)?$/.exec(value.trim())
  if (numeric) return ID3_GENRES[Number(numeric[1])] ?? value.trim()
  const named = /^\((\d+)\)\s*(.*)$/.exec(value.trim())
  if (named) return named[2]?.trim() || ID3_GENRES[Number(named[1])] || value.trim()
  return value.trim()
}

function mergeTags(base: AudioTags, extra: AudioTags): AudioTags {
  return {
    title: extra.title || base.title,
    artist: extra.artist || base.artist,
    album: extra.album || base.album,
    genre: extra.genre || base.genre,
    year: extra.year || base.year,
    trackNumber: extra.trackNumber || base.trackNumber,
    durationSeconds: extra.durationSeconds || base.durationSeconds,
  }
}

function readId3v2(bytes: Uint8Array): AudioTags {
  if (bytes.length < 10 || ascii(bytes, 0, 3) !== 'ID3') return {}
  const version = bytes[3] ?? 0
  const flags = bytes[5] ?? 0
  const size = synchsafe(bytes, 6)
  let offset = 10
  if (flags & 0x40) {
    const ext = version >= 4 ? synchsafe(bytes, 10) : u32be(bytes, 10)
    offset += version >= 4 ? ext : ext + 4
  }
  const end = Math.min(bytes.length, 10 + size)
  const tags: AudioTags = {}
  while (offset + (version === 2 ? 6 : 10) <= end) {
    const idLen = version === 2 ? 3 : 4
    const header = version === 2 ? 6 : 10
    const id = ascii(bytes, offset, idLen)
    if (!id.trim() || id.charCodeAt(0) === 0) break
    const frameSize = version === 2 ? ((bytes[offset + 3] ?? 0) << 16) | ((bytes[offset + 4] ?? 0) << 8) | (bytes[offset + 5] ?? 0) : version >= 4 ? synchsafe(bytes, offset + 4) : u32be(bytes, offset + 4)
    if (frameSize <= 0 || offset + header + frameSize > end) break
    const data = bytes.subarray(offset + header, offset + header + frameSize)
    if (id === 'TIT2' || id === 'TT2') tags.title = decodeText(data.subarray(1), data[0] ?? 0)
    else if (id === 'TPE1' || id === 'TP1') tags.artist = decodeText(data.subarray(1), data[0] ?? 0)
    else if (id === 'TALB' || id === 'TAL') tags.album = decodeText(data.subarray(1), data[0] ?? 0)
    else if (id === 'TCON' || id === 'TCO') tags.genre = cleanGenre(decodeText(data.subarray(1), data[0] ?? 0))
    else if (id === 'TRCK' || id === 'TRK') tags.trackNumber = parseTrackNumber(decodeText(data.subarray(1), data[0] ?? 0))
    else if (id === 'TYER' || id === 'TYE' || id === 'TDRC') tags.year = parseYear(decodeText(data.subarray(1), data[0] ?? 0))
    else if (id === 'TLEN' || id === 'TLE') {
      const ms = Number(decodeText(data.subarray(1), data[0] ?? 0))
      if (Number.isFinite(ms) && ms > 0) tags.durationSeconds = ms / 1000
    }
    offset += header + frameSize
  }
  return tags
}

function readId3v1(bytes: Uint8Array): AudioTags {
  if (bytes.length < 128) return {}
  const start = bytes.length - 128
  if (ascii(bytes, start, 3) !== 'TAG') return {}
  const tags: AudioTags = {
    title: latinField(bytes, start + 3, 30) || undefined,
    artist: latinField(bytes, start + 33, 30) || undefined,
    album: latinField(bytes, start + 63, 30) || undefined,
    year: parseYear(latinField(bytes, start + 93, 4)),
    genre: ID3_GENRES[bytes[start + 127] ?? 255],
  }
  if (bytes[start + 125] === 0 && (bytes[start + 126] ?? 0) > 0) tags.trackNumber = bytes[start + 126]
  return tags
}

function readWav(bytes: Uint8Array): AudioTags {
  if (bytes.length < 12 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WAVE') return {}
  const tags: AudioTags = {}
  let offset = 12
  let sampleRate = 0
  let channels = 1
  let bits = 16
  let dataSize = 0
  while (offset + 8 <= bytes.length) {
    const id = ascii(bytes, offset, 4)
    const size = u32le(bytes, offset + 4)
    const start = offset + 8
    const end = Math.min(bytes.length, start + size)
    if (id === 'fmt ' && size >= 16) {
      channels = u16le(bytes, start + 2) || 1
      sampleRate = u32le(bytes, start + 4)
      bits = u16le(bytes, start + 14) || 16
    } else if (id === 'data') {
      dataSize = size
    } else if (id === 'LIST' && ascii(bytes, start, 4) === 'INFO') {
      let info = start + 4
      while (info + 8 <= end) {
        const key = ascii(bytes, info, 4)
        const infoSize = u32le(bytes, info + 4)
        const value = latinField(bytes, info + 8, infoSize)
        if (key === 'INAM') tags.title = value || tags.title
        else if (key === 'IART') tags.artist = value || tags.artist
        else if (key === 'IPRD') tags.album = value || tags.album
        else if (key === 'IGNR') tags.genre = value || tags.genre
        else if (key === 'ICRD') tags.year = parseYear(value) ?? tags.year
        else if (key === 'ITRK' || key === 'IPRT' || key === 'TRCK') tags.trackNumber = parseTrackNumber(value) ?? tags.trackNumber
        info += 8 + infoSize + (infoSize % 2)
      }
    }
    offset = start + size + (size % 2)
  }
  const bytesPerSec = sampleRate * channels * Math.max(1, bits / 8)
  if (bytesPerSec > 0 && dataSize > 0) tags.durationSeconds = dataSize / bytesPerSec
  return tags
}

function readOgg(bytes: Uint8Array): AudioTags {
  const tags: AudioTags = {}
  const marker = [0x03, 0x76, 0x6f, 0x72, 0x62, 0x69, 0x73]
  let found = -1
  for (let i = 0; i + marker.length < bytes.length; i += 1) {
    if (marker.every((value, index) => bytes[i + index] === value)) {
      found = i + marker.length
      break
    }
  }
  if (found < 0 || found + 8 > bytes.length) return tags
  let offset = found
  const vendorLen = u32le(bytes, offset)
  offset += 4 + vendorLen
  if (offset + 4 > bytes.length) return tags
  const count = u32le(bytes, offset)
  offset += 4
  for (let i = 0; i < count && offset + 4 <= bytes.length; i += 1) {
    const length = u32le(bytes, offset)
    offset += 4
    if (offset + length > bytes.length) break
    const comment = new TextDecoder('utf-8').decode(bytes.subarray(offset, offset + length))
    offset += length
    const eq = comment.indexOf('=')
    if (eq < 1) continue
    const key = comment.slice(0, eq).toUpperCase()
    const value = comment.slice(eq + 1).trim()
    if (key === 'TITLE') tags.title = value
    else if (key === 'ARTIST') tags.artist = value
    else if (key === 'ALBUM') tags.album = value
    else if (key === 'GENRE') tags.genre = value
    else if (key === 'DATE' || key === 'YEAR') tags.year = parseYear(value)
    else if (key === 'TRACKNUMBER') tags.trackNumber = parseTrackNumber(value)
  }
  return tags
}

export function readAudioTags(bytes: Uint8Array, fileName = ''): AudioTags {
  const lower = fileName.toLowerCase()
  let tags: AudioTags = {}
  if (ascii(bytes, 0, 3) === 'ID3' || lower.endsWith('.mp3')) tags = mergeTags(tags, readId3v2(bytes))
  if (lower.endsWith('.mp3') || ascii(bytes, Math.max(0, bytes.length - 128), 3) === 'TAG') tags = mergeTags(readId3v1(bytes), tags)
  if (ascii(bytes, 0, 4) === 'RIFF' || lower.endsWith('.wav')) tags = mergeTags(tags, readWav(bytes))
  if (ascii(bytes, 0, 4) === 'OggS' || lower.endsWith('.ogg')) tags = mergeTags(tags, readOgg(bytes))
  return tags
}

export function durationLabel(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00'
  const whole = Math.max(0, Math.round(seconds))
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export async function probeAudioDuration(blob: Blob): Promise<number> {
  if (typeof Audio === 'undefined') return 0
  const url = URL.createObjectURL(blob)
  try {
    const audio = new Audio()
    audio.preload = 'metadata'
    return await new Promise((resolve) => {
      const finish = (value: number) => {
        audio.src = ''
        resolve(value)
      }
      audio.addEventListener('loadedmetadata', () => finish(Number.isFinite(audio.duration) ? audio.duration : 0), { once: true })
      audio.addEventListener('error', () => finish(0), { once: true })
      audio.src = url
    })
  } catch {
    return 0
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function applyAudioTags<T extends { title: string; artist: string; album: string; genre: string; year: number; duration: string; trackNumber?: number }>(
  track: T,
  tags: AudioTags,
  fallback: { title: string; artist: string },
): T {
  const placeholderArtist = !track.artist || track.artist === 'Arquivo local' || track.artist === 'Artista local'
  const placeholderTitle = !track.title || track.title === fallback.title
  return {
    ...track,
    title: tags.title || (placeholderTitle ? fallback.title : track.title),
    artist: tags.artist || (placeholderArtist ? fallback.artist : track.artist),
    album: tags.album || track.album,
    genre: tags.genre || track.genre,
    year: tags.year || track.year,
    trackNumber: tags.trackNumber || track.trackNumber,
    duration: tags.durationSeconds ? durationLabel(tags.durationSeconds) : track.duration,
  }
}
