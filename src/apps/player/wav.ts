const SAMPLE_RATE = 22050

function hashSeed(seed: string): number {
  let hash = 2166136261
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return hash >>> 0
}

function rng(seed: number): () => number {
  let state = seed || 1
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function writeHeader(view: DataView, dataSize: number): void {
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, dataSize, true)
}

export function wavDurationSeconds(bytes: Uint8Array): number {
  if (bytes.byteLength < 44) return 0
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const rate = view.getUint32(24, true) || SAMPLE_RATE
  const dataSize = view.getUint32(40, true)
  return dataSize / (rate * 2)
}

export function wavPeak(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let peak = 0
  for (let offset = 44; offset + 1 < bytes.byteLength; offset += 2) {
    peak = Math.max(peak, Math.abs(view.getInt16(offset, true)))
  }
  return peak
}

export function generateMusicWav(seed: string, seconds = 24): Uint8Array {
  const samples = Math.max(SAMPLE_RATE, Math.floor(SAMPLE_RATE * seconds))
  const dataSize = samples * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  writeHeader(view, dataSize)

  const hash = hashSeed(seed)
  const random = rng(hash)
  const scale = [0, 2, 3, 5, 7, 8, 10]
  const root = 110 + (hash % 40)
  const bpm = 92 + (hash % 28)
  const beat = Math.max(1, Math.floor((SAMPLE_RATE * 60) / bpm))
  const bar = beat * 4
  const melody = Array.from({ length: 16 }, () => scale[Math.floor(random() * scale.length)])
  const bassLine = Array.from({ length: 8 }, () => scale[Math.floor(random() * scale.length)])

  for (let i = 0; i < samples; i += 1) {
    const t = i / SAMPLE_RATE
    const beatPos = i % beat
    const step = Math.floor(i / beat)
    const inBeat = beatPos / beat
    const kickEnv = Math.exp(-inBeat * 14)
    const kickFreq = 92 * Math.exp(-inBeat * 8) + 38
    const kick = Math.sin(2 * Math.PI * kickFreq * t) * kickEnv * 0.42

    const hatEnv = beatPos < SAMPLE_RATE * 0.04 ? Math.exp(-beatPos / 180) : 0
    const hat = (random() * 2 - 1) * hatEnv * (step % 2 === 0 ? 0.08 : 0.14)

    const snareOn = step % 4 === 2
    const snareEnv = snareOn ? Math.exp(-inBeat * 10) : 0
    const snare = (random() * 2 - 1) * snareEnv * 0.16

    const bassNote = bassLine[Math.floor(i / bar) % bassLine.length]
    const bassFreq = (root / 2) * 2 ** (bassNote / 12)
    const bassEnv = Math.min(1, beatPos / 300) * Math.min(1, (beat - beatPos) / 700)
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.22
    const bassFifth = Math.sin(2 * Math.PI * bassFreq * 1.5 * t) * bassEnv * 0.06

    const melodyNote = melody[step % melody.length]
    const melodyFreq = root * 2 * 2 ** (melodyNote / 12)
    const melodyEnv = Math.min(1, beatPos / 180) * Math.min(1, (beat - beatPos) / 500)
    const lead = Math.sin(2 * Math.PI * melodyFreq * t) * melodyEnv * 0.16
    const leadHarm = Math.sin(2 * Math.PI * melodyFreq * 2 * t) * melodyEnv * 0.05

    const padFreq = root * 2 ** (scale[(hash + Math.floor(i / (bar * 2))) % scale.length] / 12)
    const pad = Math.sin(2 * Math.PI * padFreq * t) * 0.05

    const fadeIn = Math.min(1, i / (SAMPLE_RATE * 0.08))
    const fadeOut = Math.min(1, (samples - i) / (SAMPLE_RATE * 0.18))
    const mixed = (kick + hat + snare + bass + bassFifth + lead + leadHarm + pad) * fadeIn * fadeOut
    const clipped = Math.max(-1, Math.min(1, mixed))
    view.setInt16(44 + i * 2, clipped * 32767, true)
  }

  return new Uint8Array(buffer)
}

export function formatClock(total: number): string {
  const safe = Math.max(0, Math.floor(total))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function parseClock(value: string): number {
  const parts = value.split(':').map((part) => Number(part))
  if (parts.some((part) => Number.isNaN(part))) return 0
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return 0
}
