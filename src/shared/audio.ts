let ctx: AudioContext | null = null
let volume = 0.7
let enabled = true
let playback: { osc: OscillatorNode; gain: GainNode } | null = null

const SAMPLE_BASE = '/sounds'

const samples = {
  asterisk: 'chord.wav',
  balloon: 'balloon.wav',
  batteryCritical: 'battery-critical.wav',
  batteryLow: 'battery-low.wav',
  contactOnline: 'chimes.wav',
  criticalStop: 'critical-stop.wav',
  defaultBeep: 'default.wav',
  emptyRecycle: 'recycle.wav',
  error: 'error.wav',
  exclamation: 'exclamation.wav',
  gameWin: 'tada.wav',
  hardwareFail: 'hardware-fail.wav',
  hardwareInsert: 'hardware-insert.wav',
  hardwareRemove: 'hardware-remove.wav',
  logoff: 'logoff.wav',
  logon: 'logon.wav',
  menuCommand: 'menu-command.wav',
  minimize: 'minimize.wav',
  navigation: 'navigation-start.wav',
  newMail: 'notify.wav',
  notify: 'xp-notify.wav',
  pageDone: 'xp-information-bar.wav',
  popupBlocked: 'xp-popup-blocked.wav',
  printComplete: 'print-complete.wav',
  recycle: 'xp-recycle.wav',
  restore: 'restore.wav',
  ringIn: 'xp-ringin.wav',
  ringOut: 'xp-ringout.wav',
  shutdown: 'shutdown.wav',
  startMenu: 'xp-start.wav',
  startup: 'startup.wav',
  message: 'ding.wav',
  feed: 'feed-discovered.wav',
  information: 'xp-information-bar.wav',
} as const

type SampleId = keyof typeof samples

const sampleCache = new Map<string, HTMLAudioElement>()

interface Tone {
  freq: number
  dur: number
  delay?: number
  type?: OscillatorType
  gain?: number
  attack?: number
  slideTo?: number
}

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function setAudioEnabled(value: boolean): void {
  enabled = value
}

export function setMasterVolume(value: number): void {
  volume = Math.max(0, Math.min(1, value))
}

function sampleElement(file: string): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null
  let element = sampleCache.get(file)
  if (!element) {
    element = new Audio(`${SAMPLE_BASE}/${file}`)
    element.preload = 'auto'
    sampleCache.set(file, element)
  }
  return element
}

function playSample(id: SampleId, fallback?: () => void): void {
  if (!enabled || volume <= 0) return
  const source = sampleElement(samples[id])
  if (!source) {
    fallback?.()
    return
  }
  const node = source.cloneNode(true) as HTMLAudioElement
  node.volume = volume
  void node.play().catch(() => fallback?.())
}

function play(tones: Tone[]): void {
  if (!enabled || volume <= 0) return
  const audio = context()
  if (!audio) return
  const now = audio.currentTime
  for (const tone of tones) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    const start = now + (tone.delay ?? 0)
    const peak = Math.max(0.0002, (tone.gain ?? 0.05) * volume)
    osc.type = tone.type ?? 'sine'
    osc.frequency.setValueAtTime(Math.max(20, tone.freq), start)
    if (tone.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, tone.slideTo), start + tone.dur)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(peak, start + (tone.attack ?? 0.012))
    gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.dur)
    osc.connect(gain)
    gain.connect(audio.destination)
    osc.start(start)
    osc.stop(start + tone.dur + 0.03)
  }
}

function noise(duration: number, gainValue = 0.04, delay = 0): void {
  if (!enabled || volume <= 0) return
  const audio = context()
  if (!audio) return
  const length = Math.max(1, Math.floor(audio.sampleRate * duration))
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length)
  const source = audio.createBufferSource()
  const gain = audio.createGain()
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 900
  source.buffer = buffer
  const start = audio.currentTime + delay
  gain.gain.setValueAtTime(gainValue * volume, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(audio.destination)
  source.start(start)
  source.stop(start + duration + 0.02)
}

function chord(freqs: number[], dur: number, delay = 0, type: OscillatorType = 'sine', gain = 0.035): Tone[] {
  return freqs.map((freq) => ({ freq, dur, delay, type, gain, attack: 0.03 }))
}

export function stopPlaybackTone(): void {
  if (!playback) return
  try {
    playback.osc.stop()
  } catch {
    /* already stopped */
  }
  playback.osc.disconnect()
  playback.gain.disconnect()
  playback = null
}

export function startPlaybackTone(seed: string, level: number): void {
  stopPlaybackTone()
  if (!enabled || volume <= 0 || level <= 0) return
  const audio = context()
  if (!audio) return
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'triangle'
  osc.frequency.value = 196 + (hash % 320)
  gain.gain.value = 0.035 * volume * Math.max(0, Math.min(1, level))
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start()
  playback = { osc, gain }
}

export const sounds = {
  click(): void {
    play([{ freq: 920, dur: 0.035, type: 'square', gain: 0.025 }])
  },
  error(): void {
    playSample('error', () => {
      play([
        { freq: 196, dur: 0.16, type: 'sawtooth', gain: 0.05 },
        { freq: 147, dur: 0.22, delay: 0.12, type: 'sawtooth', gain: 0.045 },
      ])
    })
  },
  criticalStop(): void {
    playSample('criticalStop', () => {
      play([
        ...chord([174, 220, 261], 0.28, 0, 'sawtooth', 0.04),
        ...chord([146, 185, 220], 0.34, 0.22, 'sawtooth', 0.035),
      ])
    })
  },
  exclamation(): void {
    playSample('exclamation', () => {
      play([
        { freq: 740, dur: 0.09, type: 'triangle', gain: 0.05 },
        { freq: 554, dur: 0.16, delay: 0.1, type: 'triangle', gain: 0.045 },
      ])
    })
  },
  asterisk(): void {
    playSample('asterisk', () => {
      play([
        { freq: 523, dur: 0.08, type: 'sine', gain: 0.04 },
        { freq: 784, dur: 0.14, delay: 0.08, type: 'sine', gain: 0.04 },
      ])
    })
  },
  defaultBeep(): void {
    playSample('defaultBeep', () => {
      play([{ freq: 800, dur: 0.12, type: 'square', gain: 0.035 }])
    })
  },
  notify(): void {
    playSample('notify', () => {
      play([
        { freq: 698, dur: 0.08, type: 'triangle', gain: 0.045 },
        { freq: 932, dur: 0.12, delay: 0.09, type: 'triangle', gain: 0.04 },
      ])
    })
  },
  balloon(): void {
    playSample('balloon', () => {
      play([
        { freq: 880, dur: 0.07, type: 'sine', gain: 0.04 },
        { freq: 1174, dur: 0.1, delay: 0.08, type: 'sine', gain: 0.035 },
      ])
    })
  },
  boot(): void {
    sounds.startup()
  },
  startup(): void {
    playSample('startup', () => {
      play([
        ...chord([196, 247, 294], 0.35, 0, 'sine', 0.03),
        ...chord([247, 311, 370], 0.4, 0.28, 'sine', 0.032),
        ...chord([294, 370, 440], 0.55, 0.58, 'triangle', 0.03),
        { freq: 587, dur: 0.7, delay: 0.95, type: 'sine', gain: 0.028, attack: 0.08 },
      ])
    })
  },
  shutdown(): void {
    playSample('shutdown', () => {
      play([
        ...chord([440, 349, 262], 0.28, 0, 'sine', 0.03),
        ...chord([349, 262, 196], 0.34, 0.24, 'sine', 0.028),
        { freq: 147, dur: 0.45, delay: 0.5, type: 'triangle', gain: 0.03 },
      ])
    })
  },
  logon(): void {
    playSample('logon', () => {
      play([
        { freq: 392, dur: 0.12, type: 'sine', gain: 0.035 },
        { freq: 523, dur: 0.14, delay: 0.1, type: 'sine', gain: 0.035 },
        { freq: 659, dur: 0.22, delay: 0.22, type: 'triangle', gain: 0.03 },
      ])
    })
  },
  logoff(): void {
    playSample('logoff', () => {
      play([
        { freq: 659, dur: 0.12, type: 'sine', gain: 0.03 },
        { freq: 523, dur: 0.14, delay: 0.1, type: 'sine', gain: 0.03 },
        { freq: 392, dur: 0.22, delay: 0.22, type: 'triangle', gain: 0.028 },
      ])
    })
  },
  recycle(): void {
    playSample('recycle', () => {
      noise(0.16, 0.05)
      play([{ freq: 180, dur: 0.12, type: 'triangle', gain: 0.03, slideTo: 90 }])
    })
  },
  emptyRecycle(): void {
    playSample('emptyRecycle', () => {
      noise(0.22, 0.055)
      play([
        { freq: 220, dur: 0.1, type: 'square', gain: 0.025 },
        { freq: 140, dur: 0.16, delay: 0.1, type: 'triangle', gain: 0.03, slideTo: 80 },
      ])
    })
  },
  hardwareInsert(): void {
    playSample('hardwareInsert', () => {
      play([
        { freq: 620, dur: 0.08, type: 'sine', gain: 0.04 },
        { freq: 880, dur: 0.12, delay: 0.09, type: 'sine', gain: 0.04 },
      ])
    })
  },
  hardwareRemove(): void {
    playSample('hardwareRemove', () => {
      play([
        { freq: 880, dur: 0.08, type: 'sine', gain: 0.04 },
        { freq: 620, dur: 0.12, delay: 0.09, type: 'sine', gain: 0.035 },
      ])
    })
  },
  hardwareFail(): void {
    playSample('hardwareFail', () => {
      play([
        { freq: 240, dur: 0.1, type: 'square', gain: 0.04 },
        { freq: 180, dur: 0.16, delay: 0.1, type: 'square', gain: 0.035 },
      ])
    })
  },
  menuPopup(): void {
    play([{ freq: 640, dur: 0.04, type: 'triangle', gain: 0.02 }])
  },
  menuCommand(): void {
    playSample('menuCommand', () => {
      play([{ freq: 510, dur: 0.035, type: 'square', gain: 0.018 }])
    })
  },
  startMenu(): void {
    playSample('startMenu', () => {
      play([
        { freq: 420, dur: 0.05, type: 'triangle', gain: 0.025 },
        { freq: 630, dur: 0.07, delay: 0.04, type: 'triangle', gain: 0.022 },
      ])
    })
  },
  minimize(): void {
    playSample('minimize', () => {
      play([{ freq: 480, dur: 0.09, type: 'sine', gain: 0.03, slideTo: 240 }])
    })
  },
  maximize(): void {
    playSample('restore', () => {
      play([{ freq: 280, dur: 0.1, type: 'sine', gain: 0.03, slideTo: 520 }])
    })
  },
  restore(): void {
    playSample('restore', () => {
      play([{ freq: 360, dur: 0.08, type: 'sine', gain: 0.028, slideTo: 300 }])
    })
  },
  openProgram(): void {
    play([
      { freq: 330, dur: 0.06, type: 'triangle', gain: 0.025 },
      { freq: 494, dur: 0.09, delay: 0.05, type: 'triangle', gain: 0.025 },
    ])
  },
  closeProgram(): void {
    play([
      { freq: 494, dur: 0.06, type: 'triangle', gain: 0.022 },
      { freq: 330, dur: 0.09, delay: 0.05, type: 'triangle', gain: 0.022 },
    ])
  },
  navigation(): void {
    playSample('navigation', () => {
      play([{ freq: 700, dur: 0.05, type: 'sine', gain: 0.02, slideTo: 860 }])
    })
  },
  browserClick(skin: 'mosaic' | 'netscape' | 'ie5' | 'ie6' | 'ie7' | 'ie8' | 'ie9' | 'firefox' | 'opera' = 'ie7'): void {
    if (skin === 'mosaic' || skin === 'ie5' || skin === 'ie6') {
      play([{ freq: 1180, dur: 0.028, type: 'square', gain: 0.028 }])
      return
    }
    if (skin === 'netscape') {
      play([{ freq: 640, dur: 0.04, type: 'triangle', gain: 0.03 }])
      return
    }
    if (skin === 'firefox' || skin === 'opera') {
      play([{ freq: 880, dur: 0.03, type: 'sine', gain: 0.022 }])
      return
    }
    play([{ freq: 920, dur: 0.03, type: 'square', gain: 0.02 }])
  },
  pageDone(): void {
    playSample('pageDone', () => {
      play([
        { freq: 740, dur: 0.05, type: 'sine', gain: 0.02 },
        { freq: 988, dur: 0.07, delay: 0.05, type: 'sine', gain: 0.018 },
      ])
    })
  },
  dialup(): void {
    noise(0.18, 0.05)
    play([
      { freq: 1200, dur: 0.12, type: 'square', gain: 0.03 },
      { freq: 2400, dur: 0.1, delay: 0.12, type: 'square', gain: 0.028 },
      { freq: 980, dur: 0.16, delay: 0.24, type: 'sawtooth', gain: 0.025, slideTo: 420 },
      { freq: 1640, dur: 0.2, delay: 0.42, type: 'square', gain: 0.022 },
    ])
    noise(0.22, 0.04, 0.62)
  },
  printComplete(): void {
    playSample('printComplete', () => {
      play([
        { freq: 587, dur: 0.08, type: 'sine', gain: 0.03 },
        { freq: 784, dur: 0.12, delay: 0.09, type: 'sine', gain: 0.03 },
      ])
    })
  },
  newMail(): void {
    playSample('newMail', () => {
      play([
        { freq: 659, dur: 0.07, type: 'triangle', gain: 0.035 },
        { freq: 784, dur: 0.07, delay: 0.08, type: 'triangle', gain: 0.035 },
        { freq: 988, dur: 0.12, delay: 0.16, type: 'triangle', gain: 0.03 },
      ])
    })
  },
  message(): void {
    playSample('message', () => {
      play([
        { freq: 740, dur: 0.06, type: 'sine', gain: 0.035 },
        { freq: 988, dur: 0.09, delay: 0.07, type: 'sine', gain: 0.03 },
      ])
    })
  },
  messageSend(): void {
    play([{ freq: 860, dur: 0.05, type: 'triangle', gain: 0.025 }])
  },
  contactOnline(): void {
    playSample('contactOnline', () => {
      play([
        { freq: 523, dur: 0.07, type: 'sine', gain: 0.03 },
        { freq: 784, dur: 0.1, delay: 0.07, type: 'sine', gain: 0.03 },
      ])
    })
  },
  nudge(): void {
    play([
      { freq: 180, dur: 0.08, type: 'square', gain: 0.04 },
      { freq: 220, dur: 0.08, delay: 0.09, type: 'square', gain: 0.04 },
      { freq: 180, dur: 0.1, delay: 0.18, type: 'square', gain: 0.04 },
    ])
  },
  icq(): void {
    play([
      { freq: 880, dur: 0.05, type: 'square', gain: 0.03 },
      { freq: 660, dur: 0.05, delay: 0.07, type: 'square', gain: 0.03 },
      { freq: 880, dur: 0.08, delay: 0.14, type: 'square', gain: 0.028 },
    ])
  },
  ringIn(): void {
    playSample('ringIn', () => {
      play([
        { freq: 440, dur: 0.18, type: 'sine', gain: 0.03 },
        { freq: 480, dur: 0.18, type: 'sine', gain: 0.025 },
      ])
    })
  },
  ringOut(): void {
    playSample('ringOut', () => {
      play([{ freq: 400, dur: 0.2, type: 'sine', gain: 0.025, slideTo: 360 }])
    })
  },
  batteryLow(): void {
    playSample('batteryLow', () => {
      play([
        { freq: 300, dur: 0.1, type: 'square', gain: 0.03 },
        { freq: 300, dur: 0.1, delay: 0.16, type: 'square', gain: 0.03 },
      ])
    })
  },
  batteryCritical(): void {
    playSample('batteryCritical', () => {
      play([
        { freq: 240, dur: 0.08, type: 'sawtooth', gain: 0.035 },
        { freq: 240, dur: 0.08, delay: 0.12, type: 'sawtooth', gain: 0.035 },
        { freq: 240, dur: 0.12, delay: 0.24, type: 'sawtooth', gain: 0.035 },
      ])
    })
  },
  gameClick(): void {
    play([{ freq: 500, dur: 0.03, type: 'square', gain: 0.02 }])
  },
  gameFlag(): void {
    play([{ freq: 760, dur: 0.04, type: 'triangle', gain: 0.022 }])
  },
  gameExplode(): void {
    noise(0.28, 0.07)
    play([{ freq: 90, dur: 0.25, type: 'sawtooth', gain: 0.04, slideTo: 40 }])
  },
  gameWin(): void {
    playSample('gameWin', () => {
      play([
        { freq: 523, dur: 0.1, type: 'sine', gain: 0.035 },
        { freq: 659, dur: 0.1, delay: 0.1, type: 'sine', gain: 0.035 },
        { freq: 784, dur: 0.18, delay: 0.2, type: 'sine', gain: 0.035 },
      ])
    })
  },
  card(): void {
    noise(0.05, 0.03)
    play([{ freq: 420, dur: 0.04, type: 'triangle', gain: 0.018 }])
  },
  popupBlocked(): void {
    playSample('popupBlocked', () => sounds.exclamation())
  },
  feedDiscovered(): void {
    playSample('feed', () => sounds.notify())
  },
  information(): void {
    playSample('information', () => sounds.asterisk())
  },
}
