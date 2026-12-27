export interface VizSample {
  freq: Uint8Array
  wave: Uint8Array
  bass: number
  mid: number
  treble: number
  level: number
}

const EMPTY: VizSample = {
  freq: new Uint8Array(64),
  wave: new Uint8Array(128),
  bass: 0,
  mid: 0,
  treble: 0,
  level: 0,
}

function bandAverage(freq: Uint8Array, from: number, to: number): number {
  const start = Math.max(0, Math.min(freq.length - 1, from))
  const end = Math.max(start + 1, Math.min(freq.length, to))
  let sum = 0
  for (let i = start; i < end; i += 1) sum += freq[i]
  return sum / (end - start) / 255
}

export class PlayerEngine {
  readonly audio = new Audio()
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private gain: GainNode | null = null
  private source: MediaElementAudioSourceNode | null = null
  private freq = new Uint8Array(64)
  private wave = new Uint8Array(128)
  private objectUrl: string | null = null

  constructor() {
    this.audio.preload = 'auto'
    this.audio.crossOrigin = 'anonymous'
  }

  private ensureGraph(): void {
    if (this.ctx && this.analyser && this.gain && this.source) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    this.ctx = new Ctor()
    this.analyser = this.ctx.createAnalyser()
    this.analyser.fftSize = 256
    this.analyser.smoothingTimeConstant = 0.72
    this.gain = this.ctx.createGain()
    this.source = this.ctx.createMediaElementSource(this.audio)
    this.source.connect(this.analyser)
    this.analyser.connect(this.gain)
    this.gain.connect(this.ctx.destination)
    this.freq = new Uint8Array(this.analyser.frequencyBinCount)
    this.wave = new Uint8Array(this.analyser.fftSize)
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  setVolume(volume: number, muted: boolean): void {
    const value = muted ? 0 : Math.max(0, Math.min(1, volume))
    this.audio.volume = value
    if (this.gain) this.gain.gain.value = 1
  }

  async load(url: string): Promise<void> {
    this.ensureGraph()
    if (this.objectUrl && this.objectUrl !== url && this.objectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.objectUrl)
    }
    this.objectUrl = url.startsWith('blob:') ? url : null
    this.audio.pause()
    this.audio.src = url
    this.audio.load()
    await new Promise<void>((resolve) => {
      if (this.audio.readyState >= 1) {
        resolve()
        return
      }
      const done = () => {
        this.audio.removeEventListener('loadedmetadata', done)
        this.audio.removeEventListener('error', done)
        resolve()
      }
      this.audio.addEventListener('loadedmetadata', done)
      this.audio.addEventListener('error', done)
    })
  }

  async play(): Promise<void> {
    this.ensureGraph()
    await this.audio.play()
  }

  pause(): void {
    this.audio.pause()
  }

  stop(): void {
    this.audio.pause()
    this.audio.currentTime = 0
  }

  seek(seconds: number): void {
    if (!Number.isFinite(seconds)) return
    const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : seconds
    this.audio.currentTime = Math.max(0, Math.min(duration, seconds))
  }

  sample(): VizSample {
    if (!this.analyser) return EMPTY
    this.analyser.getByteFrequencyData(this.freq)
    this.analyser.getByteTimeDomainData(this.wave)
    const bass = bandAverage(this.freq, 0, 6)
    const mid = bandAverage(this.freq, 6, 24)
    const treble = bandAverage(this.freq, 24, this.freq.length)
    return {
      freq: this.freq,
      wave: this.wave,
      bass,
      mid,
      treble,
      level: (bass + mid + treble) / 3,
    }
  }

  dispose(): void {
    this.stop()
    this.audio.removeAttribute('src')
    this.audio.load()
    if (this.objectUrl?.startsWith('blob:')) URL.revokeObjectURL(this.objectUrl)
    this.objectUrl = null
    void this.ctx?.close()
    this.ctx = null
    this.analyser = null
    this.gain = null
    this.source = null
  }
}
