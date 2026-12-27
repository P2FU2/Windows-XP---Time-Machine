import type { VizSample } from './engine'

export type VizId =
  | 'blazing-burn'
  | 'blazing-fiery'
  | 'blazing-paint'
  | 'cubes-flower'
  | 'cubes-rhythm'
  | 'cubes-sheer'
  | 'pulse-lip'
  | 'pulse-island'
  | 'pulse-steel'
  | 'trilogy1-pulsar'
  | 'trilogy1-wings'
  | 'trilogy1-twirl'
  | 'trilogy2-sine'
  | 'trilogy2-4d'
  | 'trilogy2-math'
  | 'trilogy3-lava'
  | 'trilogy3-cloud'
  | 'trilogy3-undulation'
  | 'picture-pop'
  | 'picture-zoom'
  | 'picture-dissolve'
  | 'picture2-twirl'
  | 'picture2-slide'
  | 'psych-upcuber'
  | 'psych-ribbons'
  | 'psych-hypno'
  | 'psych-giger'
  | 'psych-distort'
  | 'psych-bubbles'
  | 'psych-album3d'
  | 'dungeon-dark'
  | 'dungeon-torch'
  | 'grind-floor'
  | 'tunes-notes'
  | 't3-tunnel'
  | 'softy-winter'
  | 'winter-yule'
  | 'winter-snow'
  | 'winter-picture'

export interface VizPreset {
  id: VizId
  group: string
  label: string
}

export const VIZ_PRESETS: VizPreset[] = [
  { id: 'blazing-burn', group: 'Blazing Colors', label: 'Burning Dance' },
  { id: 'blazing-fiery', group: 'Blazing Colors', label: 'Fiery Colors' },
  { id: 'blazing-paint', group: 'Blazing Colors', label: 'Paint Can' },
  { id: 'cubes-flower', group: 'Color Cubes', label: 'Flower Boxes' },
  { id: 'cubes-rhythm', group: 'Color Cubes', label: 'Rhythmic Squares' },
  { id: 'cubes-sheer', group: 'Color Cubes', label: 'Sheer Delight' },
  { id: 'pulse-lip', group: 'Pulsing Colors', label: 'Lip Sink' },
  { id: 'pulse-island', group: 'Pulsing Colors', label: 'Musical Island' },
  { id: 'pulse-steel', group: 'Pulsing Colors', label: 'Steel Rhythm' },
  { id: 'trilogy1-pulsar', group: 'Trilogy I', label: 'Pulsar' },
  { id: 'trilogy1-wings', group: 'Trilogy I', label: 'Wings' },
  { id: 'trilogy1-twirl', group: 'Trilogy I', label: 'Twirling' },
  { id: 'trilogy2-sine', group: 'Trilogy II', label: 'Musical Sine' },
  { id: 'trilogy2-4d', group: 'Trilogy II', label: '4th Dimension' },
  { id: 'trilogy2-math', group: 'Trilogy II', label: 'Mathical Music' },
  { id: 'trilogy3-lava', group: 'Trilogy III', label: 'Lava' },
  { id: 'trilogy3-cloud', group: 'Trilogy III', label: 'Mystic Cloud' },
  { id: 'trilogy3-undulation', group: 'Trilogy III', label: 'Undulation' },
  { id: 'picture-pop', group: 'Picture', label: 'Pop Transition' },
  { id: 'picture-zoom', group: 'Picture', label: 'Zoom Transition' },
  { id: 'picture-dissolve', group: 'Picture', label: 'Dissolve Transition' },
  { id: 'picture2-twirl', group: 'Picture II', label: 'Twirl' },
  { id: 'picture2-slide', group: 'Picture II', label: 'Slide' },
  { id: 'psych-upcuber', group: 'Psychedelia', label: 'Up Cuber' },
  { id: 'psych-ribbons', group: 'Psychedelia', label: 'Ribbons' },
  { id: 'psych-hypno', group: 'Psychedelia', label: 'Hypnobloom' },
  { id: 'psych-giger', group: 'Psychedelia', label: 'Gigertron 3D' },
  { id: 'psych-distort', group: 'Psychedelia', label: 'Distortion' },
  { id: 'psych-bubbles', group: 'Psychedelia', label: 'Bubbles' },
  { id: 'psych-album3d', group: 'Psychedelia', label: 'Album Art 3D' },
  { id: 'dungeon-dark', group: 'Dungeon', label: 'Corredor' },
  { id: 'dungeon-torch', group: 'Dungeon', label: 'Tochas' },
  { id: 'grind-floor', group: 'Grind', label: 'Pista' },
  { id: 'tunes-notes', group: 'Tunes', label: 'Notas' },
  { id: 't3-tunnel', group: 'T3', label: 'Túnel' },
  { id: 'softy-winter', group: 'Softy II', label: 'Inverno' },
  { id: 'winter-yule', group: 'Winter', label: 'Yule Log' },
  { id: 'winter-snow', group: 'Winter', label: 'Neve' },
  { id: 'winter-picture', group: 'Winter', label: 'Picture Winter' },
]

export const DEFAULT_VIZ: VizId = 'blazing-fiery'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  hue: number
}

interface Blob {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  hue: number
}

interface Flake {
  x: number
  y: number
  s: number
  v: number
}

interface Note {
  x: number
  y: number
  vy: number
  hue: number
  life: number
}

export interface VizState {
  peaks: number[]
  particles: Particle[]
  blobs: Blob[]
  flakes: Flake[]
  notes: Note[]
  hue: number
  trail: HTMLCanvasElement | null
  preset: number
  cam: number
  pic: number
  picT: number
}

export function createVizState(): VizState {
  return {
    peaks: Array.from({ length: 64 }, () => 0),
    particles: [],
    blobs: [],
    flakes: [],
    notes: [],
    hue: 18,
    trail: null,
    preset: 0,
    cam: 0,
    pic: 0,
    picT: 0,
  }
}

function ensureTrail(state: VizState, width: number, height: number): CanvasRenderingContext2D | null {
  if (!state.trail) state.trail = document.createElement('canvas')
  if (state.trail.width !== width || state.trail.height !== height) {
    state.trail.width = width
    state.trail.height = height
  }
  return state.trail.getContext('2d')
}

function copyTrail(ctx: CanvasRenderingContext2D, state: VizState, width: number, height: number): void {
  const trail = ensureTrail(state, width, height)
  if (!trail || !state.trail) return
  trail.clearRect(0, 0, width, height)
  trail.drawImage(ctx.canvas, 0, 0, width, height)
}

function waveSample(sample: VizSample, index: number): number {
  return ((sample.wave[index % sample.wave.length] ?? 128) - 128) / 128
}

function freqAt(sample: VizSample, t: number): number {
  const bin = Math.min(sample.freq.length - 1, Math.max(0, Math.floor(t * (sample.freq.length - 1))))
  return (sample.freq[bin] ?? 0) / 255
}

function fade(ctx: CanvasRenderingContext2D, width: number, height: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, width, height)
}

function drawBlazing(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number, mode: 'burn' | 'fiery' | 'paint'): void {
  const hue = mode === 'paint' ? (state.hue + time * 18) % 360 : 12 + sample.mid * 28
  fade(ctx, width, height, mode === 'fiery' ? '#140400' : '#080204')
  const bands = mode === 'burn' ? 18 : 12
  for (let i = 0; i < bands; i += 1) {
    const mag = freqAt(sample, i / bands)
    const y = height - ((i + 1) / bands) * height
    const h = (height / bands) * (0.55 + mag * 1.4 + sample.bass * 0.4)
    const grad = ctx.createLinearGradient(0, y, width, y - h)
    if (mode === 'paint') {
      grad.addColorStop(0, `hsla(${(hue + i * 16) % 360}, 90%, ${28 + mag * 40}%, 0.85)`)
      grad.addColorStop(1, `hsla(${(hue + 40 + i * 10) % 360}, 80%, 60%, 0.15)`)
    } else {
      grad.addColorStop(0, `rgba(${140 + mag * 100}, ${20 + mag * 80}, 0, ${0.35 + mag * 0.5})`)
      grad.addColorStop(1, `rgba(255, ${180 + mag * 60}, 40, ${0.08 + sample.treble * 0.2})`)
    }
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= width; x += 6) {
      const wave = waveSample(sample, Math.floor((x / width) * sample.wave.length) + i)
      ctx.lineTo(x, y - h * 0.35 + wave * (12 + sample.bass * 28) + Math.sin(x * 0.03 + time * 2 + i) * 6)
    }
    ctx.lineTo(width, y)
    ctx.closePath()
    ctx.fill()
  }
  if (sample.bass > 0.45) {
    ctx.fillStyle = `rgba(255, 220, 120, ${0.08 + sample.bass * 0.18})`
    ctx.fillRect(0, 0, width, height)
  }
  state.hue = (state.hue + 0.6 + sample.treble * 4) % 360
}

function iso(x: number, y: number, z: number, cx: number, cy: number, scale: number): { x: number; y: number } {
  return { x: cx + (x - z) * scale, y: cy + (x + z) * scale * 0.5 - y * scale }
}

function drawCube(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, size: number, hue: number, cx: number, cy: number, scale: number, light: number): void {
  const p = (dx: number, dy: number, dz: number) => iso(x + dx, y + dy, z + dz, cx, cy, scale)
  const face = (pts: { x: number; y: number }[], shade: number) => {
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
    ctx.closePath()
    ctx.fillStyle = `hsla(${hue}, 78%, ${shade + light * 18}%, 0.92)`
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.stroke()
  }
  face([p(0, size, 0), p(size, size, 0), p(size, size, size), p(0, size, size)], 58)
  face([p(0, 0, size), p(size, 0, size), p(size, size, size), p(0, size, size)], 42)
  face([p(size, 0, 0), p(size, 0, size), p(size, size, size), p(size, size, 0)], 34)
}

function drawColorCubes(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, time: number, mode: 'flower' | 'rhythm' | 'sheer'): void {
  fade(ctx, width, height, mode === 'sheer' ? '#120818' : '#050510')
  const cx = width / 2
  const cy = height / 2 + 10
  const scale = Math.min(width, height) / 18
  const count = mode === 'flower' ? 7 : 5
  for (let i = 0; i < count; i += 1) {
    const mag = freqAt(sample, i / count)
    const angle = time * (0.4 + sample.mid) + (i / count) * Math.PI * 2
    const radius = mode === 'rhythm' ? 1.2 + mag * 2.4 : 2.4
    const x = Math.cos(angle) * radius - 0.5
    const z = Math.sin(angle) * radius - 0.5
    const y = mode === 'sheer' ? Math.sin(time + i) * sample.bass * 1.4 : mag * 1.8
    const size = 0.7 + mag * 1.1 + sample.bass * 0.4
    drawCube(ctx, x, y, z, size, (i * 42 + time * 20) % 360, cx, cy, scale, mag)
  }
}

function drawPulsing(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, time: number, mode: 'lip' | 'island' | 'steel'): void {
  const pulse = 0.25 + sample.level * 0.75
  if (mode === 'steel') {
    fade(ctx, width, height, '#0a0c10')
    for (let i = 0; i < 16; i += 1) {
      const mag = freqAt(sample, i / 16)
      ctx.fillStyle = `rgba(${160 + mag * 80}, ${170 + mag * 70}, ${180 + mag * 60}, ${0.35 + mag})`
      const w = width / 16
      ctx.fillRect(i * w + 2, height - mag * height * 0.85, w - 4, mag * height * 0.85)
    }
    return
  }
  const hue = mode === 'island' ? 160 + sample.mid * 40 : 320 + sample.bass * 20
  const grad = ctx.createRadialGradient(width / 2, height / 2, 8, width / 2, height / 2, Math.max(width, height) * (0.35 + pulse * 0.4))
  grad.addColorStop(0, `hsla(${hue}, 80%, ${30 + pulse * 40}%, 1)`)
  grad.addColorStop(1, `hsla(${(hue + 40) % 360}, 70%, 8%, 1)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, height)
  ctx.beginPath()
  for (let x = 0; x <= width; x += 3) {
    const y = height * 0.55 + waveSample(sample, Math.floor((x / width) * sample.wave.length)) * (20 + sample.bass * 40) + Math.sin(x * 0.02 + time) * 8
    if (x === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.strokeStyle = `hsla(${(hue + 50) % 360}, 90%, 75%, 0.8)`
  ctx.lineWidth = 2 + sample.bass * 4
  ctx.stroke()
}

function drawTrilogy1(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number, mode: 'pulsar' | 'wings' | 'twirl'): void {
  if (state.trail && state.trail.width === width) {
    ctx.globalAlpha = 0.82
    ctx.drawImage(state.trail, 0, 0)
    ctx.globalAlpha = 1
    fade(ctx, width, height, 'rgba(0,0,8,0.18)')
  } else fade(ctx, width, height, '#02010a')
  const cx = width / 2
  const cy = height / 2
  const arms = mode === 'wings' ? 2 : mode === 'twirl' ? 6 : 4
  for (let a = 0; a < arms; a += 1) {
    ctx.beginPath()
    for (let i = 0; i < 48; i += 1) {
      const mag = freqAt(sample, i / 48)
      const angle = time * (mode === 'twirl' ? 1.4 : 0.5) + (a / arms) * Math.PI * 2 + i * 0.08
      const r = 12 + i * (2.2 + mag * 3) + sample.bass * 20
      const x = cx + Math.cos(angle) * r * (mode === 'wings' ? 1.4 : 1)
      const y = cy + Math.sin(angle) * r * (mode === 'wings' ? 0.55 : 1)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = `hsla(${(state.hue + a * 40) % 360}, 90%, 64%, 0.9)`
    ctx.lineWidth = 2 + sample.level * 3
    ctx.stroke()
  }
  state.hue = (state.hue + 0.8 + sample.treble * 3) % 360
  copyTrail(ctx, state, width, height)
}

function drawTrilogy2(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, time: number, mode: 'sine' | '4d' | 'math'): void {
  fade(ctx, width, height, '#04060c')
  ctx.lineWidth = 2
  const lines = mode === '4d' ? 8 : 5
  for (let n = 0; n < lines; n += 1) {
    ctx.beginPath()
    for (let x = 0; x <= width; x += 2) {
      const t = x / width
      const mag = freqAt(sample, t)
      let y = height / 2
      if (mode === 'sine') y += Math.sin(t * Math.PI * 4 + time * 2 + n) * (18 + mag * 50)
      else if (mode === '4d') y += Math.sin(t * 10 + time + n) * Math.cos(t * 6 - time) * (24 + sample.bass * 40)
      else y += Math.sin(t * Math.PI * (2 + n) + time) * (12 + mag * 36) + waveSample(sample, Math.floor(t * sample.wave.length)) * 20
      y += (n - lines / 2) * 10
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = `hsla(${190 + n * 18}, 85%, ${50 + sample.level * 25}%, 0.9)`
    ctx.stroke()
  }
}

function ensureBlobs(state: VizState, width: number, height: number, count: number): void {
  if (state.blobs.length === count) return
  state.blobs = Array.from({ length: count }, (_, i) => ({
    x: width * (0.2 + (i % 4) * 0.18),
    y: height * (0.25 + (i % 3) * 0.2),
    vx: (i % 2 === 0 ? 1 : -1) * (0.4 + i * 0.08),
    vy: (i % 3 === 0 ? 1 : -1) * (0.3 + i * 0.05),
    r: 28 + i * 6,
    hue: (i * 42) % 360,
  }))
}

function drawTrilogy3(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number, mode: 'lava' | 'cloud' | 'undulation'): void {
  fade(ctx, width, height, mode === 'lava' ? 'rgba(20, 4, 0, 0.35)' : 'rgba(4, 6, 16, 0.28)')
  if (mode === 'undulation') {
    for (let layer = 0; layer < 6; layer += 1) {
      ctx.beginPath()
      ctx.moveTo(0, height)
      for (let x = 0; x <= width; x += 4) {
        const y = height * (0.35 + layer * 0.08) + waveSample(sample, Math.floor((x / width) * sample.wave.length) + layer) * (16 + sample.bass * 30) + Math.sin(x * 0.02 + time + layer) * 10
        ctx.lineTo(x, y)
      }
      ctx.lineTo(width, height)
      ctx.closePath()
      ctx.fillStyle = `hsla(${200 + layer * 12}, 70%, ${28 + sample.mid * 30}%, 0.35)`
      ctx.fill()
    }
    return
  }
  ensureBlobs(state, width, height, mode === 'lava' ? 8 : 6)
  for (let i = 0; i < state.blobs.length; i += 1) {
    const blob = state.blobs[i]
    const mag = freqAt(sample, i / state.blobs.length)
    blob.x += blob.vx + Math.sin(time + i) * sample.mid * 1.6
    blob.y += blob.vy + Math.cos(time * 0.7 + i) * sample.bass * 1.4
    if (blob.x < -40 || blob.x > width + 40) blob.vx *= -1
    if (blob.y < -40 || blob.y > height + 40) blob.vy *= -1
    blob.hue = mode === 'lava' ? 12 + mag * 30 : (blob.hue + 0.5) % 360
    const r = blob.r + mag * 60 + sample.bass * 20
    const grad = ctx.createRadialGradient(blob.x, blob.y, 4, blob.x, blob.y, r)
    grad.addColorStop(0, `hsla(${blob.hue}, 88%, 62%, 0.75)`)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(blob.x, blob.y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function paintScene(ctx: CanvasRenderingContext2D, width: number, height: number, index: number, winter: boolean): void {
  const skies = winter ? ['#8fb4d8', '#6d8fb0', '#c9d8ea'] : ['#4f8fd6', '#f0a15a', '#1d3d6b']
  const grounds = winter ? ['#e8eef4', '#d5dee8', '#f4f7fb'] : ['#2f6b3a', '#c2a36b', '#16324f']
  ctx.fillStyle = skies[index % skies.length]
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = grounds[index % grounds.length]
  ctx.fillRect(0, height * 0.62, width, height * 0.38)
  ctx.fillStyle = winter ? '#f7fbff' : '#f4e27a'
  ctx.beginPath()
  ctx.arc(width * 0.78, height * 0.22, 18 + (index % 3) * 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = winter ? '#9bb0c4' : '#3d6b45'
  ctx.beginPath()
  ctx.moveTo(0, height * 0.62)
  ctx.lineTo(width * 0.28, height * 0.38)
  ctx.lineTo(width * 0.52, height * 0.62)
  ctx.fill()
  ctx.fillStyle = winter ? '#7f96ab' : '#2c5434'
  ctx.beginPath()
  ctx.moveTo(width * 0.4, height * 0.62)
  ctx.lineTo(width * 0.7, height * 0.34)
  ctx.lineTo(width, height * 0.62)
  ctx.fill()
}

function drawPicture(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number, mode: 'pop' | 'zoom' | 'dissolve' | 'twirl' | 'slide', winter: boolean): void {
  state.picT += 0.016 + sample.level * 0.02
  if (state.picT > 2.4) {
    state.picT = 0
    state.pic = (state.pic + 1) % 6
  }
  const next = (state.pic + 1) % 6
  const t = Math.min(1, state.picT / 0.7)
  paintScene(ctx, width, height, state.pic, winter)
  ctx.save()
  if (mode === 'zoom' || mode === 'pop') {
    const scale = mode === 'pop' ? 0.7 + t * 0.3 + sample.bass * 0.08 : 1 + state.picT * 0.04 + sample.bass * 0.06
    ctx.translate(width / 2, height / 2)
    ctx.scale(scale, scale)
    ctx.translate(-width / 2, -height / 2)
    paintScene(ctx, width, height, state.pic, winter)
  } else if (mode === 'twirl') {
    ctx.translate(width / 2, height / 2)
    ctx.rotate((1 - t) * 0.8)
    ctx.translate(-width / 2, -height / 2)
  } else if (mode === 'slide') {
    ctx.translate((1 - t) * width, 0)
  }
  if (state.picT < 0.7 && mode !== 'zoom') {
    ctx.globalAlpha = mode === 'dissolve' ? t : 1
    paintScene(ctx, width, height, next, winter)
  }
  ctx.restore()
  ctx.fillStyle = `rgba(255,255,255,${0.04 + sample.treble * 0.08})`
  ctx.fillRect(0, 0, width, height)
  void time
}

function drawPsychedelia(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number, mode: 'upcuber' | 'ribbons' | 'hypno' | 'giger' | 'distort' | 'bubbles' | 'album3d', title: string, artist: string): void {
  const cx = width / 2
  const cy = height / 2
  if (mode === 'ribbons') {
    if (state.trail && state.trail.width === width) {
      ctx.globalAlpha = 0.88
      ctx.drawImage(state.trail, 0, 0)
      ctx.globalAlpha = 1
      fade(ctx, width, height, 'rgba(8,0,16,0.12)')
    } else fade(ctx, width, height, '#080010')
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath()
      for (let x = 0; x <= width; x += 4) {
        const y = cy + Math.sin(x * 0.02 + time * 1.6 + i) * (30 + sample.bass * 40) + waveSample(sample, Math.floor((x / width) * sample.wave.length) + i * 4) * 24
        if (x === 0) ctx.moveTo(x, y + i * 8)
        else ctx.lineTo(x, y + i * 8)
      }
      ctx.strokeStyle = `hsla(${280 + i * 20}, 90%, 68%, 0.85)`
      ctx.lineWidth = 3
      ctx.stroke()
    }
    copyTrail(ctx, state, width, height)
    return
  }
  fade(ctx, width, height, '#070612')
  if (mode === 'hypno') {
    for (let ring = 12; ring >= 0; ring -= 1) {
      const mag = freqAt(sample, ring / 12)
      ctx.beginPath()
      ctx.arc(cx, cy, 10 + ring * 14 + mag * 16, 0, Math.PI * 2)
      ctx.strokeStyle = ring % 2 === 0 ? `rgba(180, 90, 255, ${0.4 + mag})` : `rgba(40, 10, 70, 0.9)`
      ctx.lineWidth = 8
      ctx.stroke()
    }
    return
  }
  if (mode === 'giger') {
    const bars = 18
    for (let i = 0; i < bars; i += 1) {
      const mag = freqAt(sample, i / bars)
      const x = 16 + i * ((width - 32) / bars)
      const h = 20 + mag * (height - 50)
      ctx.fillStyle = `rgba(${80 + mag * 120}, ${90 + mag * 80}, ${110 + mag * 90}, 0.9)`
      ctx.fillRect(x, height - 16 - h, 10, h)
      ctx.fillRect(x + 4, height - 22 - h * 0.7, 10, h * 0.7)
    }
    return
  }
  if (mode === 'bubbles') {
    ensureBlobs(state, width, height, 10)
    for (const blob of state.blobs) {
      blob.y -= 0.6 + sample.bass * 2
      blob.x += Math.sin(time + blob.hue) * 0.6
      if (blob.y < -20) blob.y = height + 20
      ctx.beginPath()
      ctx.arc(blob.x, blob.y, blob.r * (0.4 + sample.mid), 0, Math.PI * 2)
      ctx.strokeStyle = `hsla(${blob.hue}, 80%, 75%, 0.8)`
      ctx.lineWidth = 2
      ctx.stroke()
    }
    return
  }
  if (mode === 'distort' || mode === 'album3d') {
    const size = Math.min(width, height) * (0.42 + sample.bass * 0.08)
    ctx.save()
    ctx.translate(cx, cy)
    if (mode === 'album3d') ctx.rotate(Math.sin(time * 0.6) * 0.25)
    const hue = (title.length * 17 + artist.length * 9) % 360
    const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2)
    grad.addColorStop(0, `hsl(${hue}, 55%, 42%)`)
    grad.addColorStop(1, `hsl(${(hue + 40) % 360}, 60%, 18%)`)
    ctx.fillStyle = grad
    if (mode === 'distort') {
      ctx.beginPath()
      for (let i = 0; i <= 32; i += 1) {
        const a = (i / 32) * Math.PI * 2
        const r = size / 2 + waveSample(sample, i * 3) * 18
        const x = Math.cos(a) * r
        const y = Math.sin(a) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    } else {
      ctx.fillRect(-size / 2, -size / 2, size, size)
    }
    ctx.fillStyle = '#f4f7fb'
    ctx.font = 'bold 14px Tahoma, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(title || 'Media Player', 0, 4)
    ctx.restore()
    return
  }
  const cols = 6
  const rows = 4
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const mag = freqAt(sample, (x + y * cols) / (cols * rows))
      const px = (x + 0.5) * (width / cols)
      const py = (y + 0.5) * (height / rows) - mag * 18
      drawCube(ctx, 0, 0, 0, 0.7 + mag, (x * 30 + y * 18 + time * 20) % 360, px, py, 16 + mag * 10, mag)
    }
  }
}

function drawDungeon(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number, torches: boolean): void {
  state.cam += 0.04 + sample.bass * 0.12
  fade(ctx, width, height, '#090705')
  const cx = width / 2
  const cy = height / 2
  for (let i = 10; i >= 0; i -= 1) {
    const z = ((i + (state.cam % 1)) / 10)
    const w = width * (0.12 + z * 0.9)
    const h = height * (0.12 + z * 0.9)
    ctx.strokeStyle = `rgba(${90 + z * 80}, ${70 + z * 40}, ${40 + sample.mid * 40}, ${0.35 + z * 0.5})`
    ctx.lineWidth = 2
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h)
    if (torches && i % 2 === 0) {
      const flame = 8 + sample.bass * 16 + Math.sin(time * 8 + i) * 3
      ctx.fillStyle = `rgba(255, ${140 + sample.treble * 80}, 40, 0.85)`
      ctx.beginPath()
      ctx.ellipse(cx - w / 2 + 8, cy, 4, flame, 0, 0, Math.PI * 2)
      ctx.ellipse(cx + w / 2 - 8, cy, 4, flame, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawGrind(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, time: number): void {
  fade(ctx, width, height, '#120814')
  const tiles = 8
  const tw = width / tiles
  const th = height / 6
  for (let y = 0; y < 6; y += 1) {
    for (let x = 0; x < tiles; x += 1) {
      const mag = freqAt(sample, ((x + y) % tiles) / tiles)
      ctx.fillStyle = (x + y) % 2 === 0 ? `rgba(255, ${40 + mag * 180}, 120, ${0.35 + mag})` : `rgba(40, 20, 80, 0.9)`
      ctx.fillRect(x * tw, height - (y + 1) * th, tw - 1, th - 1)
    }
  }
  ctx.save()
  ctx.translate(width / 2, height * 0.38)
  ctx.rotate(time * (0.6 + sample.mid))
  ctx.strokeStyle = `rgba(255, 220, 80, ${0.5 + sample.level})`
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(0, 0, 28 + sample.bass * 24, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function drawTunes(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState): void {
  fade(ctx, width, height, 'rgba(8, 10, 24, 0.35)')
  if (sample.level > 0.08 && state.notes.length < 40) {
    state.notes.push({
      x: Math.random() * width,
      y: height + 10,
      vy: 1.2 + sample.bass * 3,
      hue: (state.hue + Math.random() * 50) % 360,
      life: 1,
    })
  }
  state.hue = (state.hue + 0.7) % 360
  state.notes = state.notes.filter((note) => note.life > 0.05 && note.y > -20)
  for (const note of state.notes) {
    note.y -= note.vy + sample.mid * 2
    note.life *= 0.992
    ctx.fillStyle = `hsla(${note.hue}, 85%, 68%, ${note.life})`
    ctx.beginPath()
    ctx.ellipse(note.x, note.y, 7, 5, -0.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(note.x + 5, note.y - 16, 2, 16)
  }
}

function drawT3(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number): void {
  state.cam += 0.08 + sample.bass * 0.2
  fade(ctx, width, height, '#05070c')
  const cx = width / 2
  const cy = height / 2
  for (let i = 0; i < 16; i += 1) {
    const z = ((i + (state.cam % 1)) / 16)
    const r = 8 + z * Math.min(width, height) * 0.55
    ctx.strokeStyle = `rgba(${140 + sample.level * 80}, ${150 + sample.mid * 70}, ${170 + sample.treble * 60}, ${0.2 + z})`
    ctx.lineWidth = 2 + z * 3
    ctx.beginPath()
    ctx.rect(cx - r, cy - r * 0.7, r * 2, r * 1.4)
    ctx.stroke()
  }
  ctx.strokeStyle = `rgba(80, 200, 255, ${0.4 + sample.bass})`
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx + Math.cos(time) * 40, cy + Math.sin(time) * 24)
  ctx.stroke()
}

function ensureFlakes(state: VizState, width: number, height: number): void {
  if (state.flakes.length > 0) return
  state.flakes = Array.from({ length: 50 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    s: 1 + Math.random() * 2.5,
    v: 0.4 + Math.random() * 1.2,
  }))
}

function drawSnow(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState): void {
  ensureFlakes(state, width, height)
  for (const flake of state.flakes) {
    flake.y += flake.v + sample.treble * 1.5
    flake.x += Math.sin(flake.y * 0.02) * 0.4
    if (flake.y > height) {
      flake.y = -4
      flake.x = Math.random() * width
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillRect(flake.x, flake.y, flake.s, flake.s)
  }
}

function drawSofty(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState, time: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#6f93b8')
  sky.addColorStop(1, '#d9e6f2')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#eef4fa'
  ctx.fillRect(0, height * 0.72, width, height * 0.28)
  drawSnow(ctx, width, height, sample, state)
  const bounce = sample.bass * 16
  const cx = width / 2
  const cy = height * 0.62 - bounce
  ctx.fillStyle = '#f7fbff'
  ctx.beginPath()
  ctx.arc(cx, cy + 28, 34, 0, Math.PI * 2)
  ctx.arc(cx, cy - 8, 24, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1b2430'
  ctx.beginPath()
  ctx.arc(cx - 7, cy - 12, 2.4, 0, Math.PI * 2)
  ctx.arc(cx + 7, cy - 12, 2.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#c45a28'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx, cy - 6)
  ctx.lineTo(cx + 12, cy - 2)
  ctx.stroke()
  ctx.save()
  ctx.translate(cx + 28, cy + 8)
  ctx.rotate(-0.6 + Math.sin(time * 4) * sample.mid)
  ctx.fillStyle = '#6b4226'
  ctx.fillRect(0, 0, 4, 36)
  ctx.restore()
}

function drawYule(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, time: number): void {
  fade(ctx, width, height, '#120804')
  ctx.fillStyle = '#3a2416'
  ctx.fillRect(width * 0.18, height * 0.62, width * 0.64, 18)
  ctx.fillStyle = '#5a3820'
  ctx.fillRect(width * 0.22, height * 0.5, width * 0.56, 22)
  for (let i = 0; i < 9; i += 1) {
    const mag = freqAt(sample, i / 9)
    const x = width * 0.28 + i * (width * 0.05)
    const h = 30 + mag * 90 + sample.bass * 40
    const grad = ctx.createLinearGradient(x, height * 0.62, x, height * 0.62 - h)
    grad.addColorStop(0, '#ff5a00')
    grad.addColorStop(0.5, '#ffb000')
    grad.addColorStop(1, 'rgba(255, 240, 180, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(x - 10, height * 0.62)
    ctx.quadraticCurveTo(x + Math.sin(time * 6 + i) * 8, height * 0.62 - h * 0.5, x, height * 0.62 - h)
    ctx.quadraticCurveTo(x - Math.sin(time * 5 + i) * 8, height * 0.62 - h * 0.45, x + 10, height * 0.62)
    ctx.fill()
  }
}

function drawWinterSnow(ctx: CanvasRenderingContext2D, width: number, height: number, sample: VizSample, state: VizState): void {
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#1a2c44')
  sky.addColorStop(1, '#8aa4bc')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#e8eef4'
  ctx.beginPath()
  ctx.moveTo(0, height)
  ctx.lineTo(0, height * 0.7)
  ctx.quadraticCurveTo(width * 0.5, height * (0.62 - sample.bass * 0.08), width, height * 0.72)
  ctx.lineTo(width, height)
  ctx.fill()
  drawSnow(ctx, width, height, sample, state)
}

export function drawVisualization(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viz: VizId,
  sample: VizSample,
  state: VizState,
  time: number,
  meta: { title: string; artist: string },
): void {
  if (width < 2 || height < 2) return
  const current = VIZ_PRESETS.some((item) => item.id === viz) ? viz : DEFAULT_VIZ
  if (current === 'blazing-burn') drawBlazing(ctx, width, height, sample, state, time, 'burn')
  else if (current === 'blazing-fiery') drawBlazing(ctx, width, height, sample, state, time, 'fiery')
  else if (current === 'blazing-paint') drawBlazing(ctx, width, height, sample, state, time, 'paint')
  else if (current === 'cubes-flower') drawColorCubes(ctx, width, height, sample, time, 'flower')
  else if (current === 'cubes-rhythm') drawColorCubes(ctx, width, height, sample, time, 'rhythm')
  else if (current === 'cubes-sheer') drawColorCubes(ctx, width, height, sample, time, 'sheer')
  else if (current === 'pulse-lip') drawPulsing(ctx, width, height, sample, time, 'lip')
  else if (current === 'pulse-island') drawPulsing(ctx, width, height, sample, time, 'island')
  else if (current === 'pulse-steel') drawPulsing(ctx, width, height, sample, time, 'steel')
  else if (current === 'trilogy1-pulsar') drawTrilogy1(ctx, width, height, sample, state, time, 'pulsar')
  else if (current === 'trilogy1-wings') drawTrilogy1(ctx, width, height, sample, state, time, 'wings')
  else if (current === 'trilogy1-twirl') drawTrilogy1(ctx, width, height, sample, state, time, 'twirl')
  else if (current === 'trilogy2-sine') drawTrilogy2(ctx, width, height, sample, time, 'sine')
  else if (current === 'trilogy2-4d') drawTrilogy2(ctx, width, height, sample, time, '4d')
  else if (current === 'trilogy2-math') drawTrilogy2(ctx, width, height, sample, time, 'math')
  else if (current === 'trilogy3-lava') drawTrilogy3(ctx, width, height, sample, state, time, 'lava')
  else if (current === 'trilogy3-cloud') drawTrilogy3(ctx, width, height, sample, state, time, 'cloud')
  else if (current === 'trilogy3-undulation') drawTrilogy3(ctx, width, height, sample, state, time, 'undulation')
  else if (current === 'picture-pop') drawPicture(ctx, width, height, sample, state, time, 'pop', false)
  else if (current === 'picture-zoom') drawPicture(ctx, width, height, sample, state, time, 'zoom', false)
  else if (current === 'picture-dissolve') drawPicture(ctx, width, height, sample, state, time, 'dissolve', false)
  else if (current === 'picture2-twirl') drawPicture(ctx, width, height, sample, state, time, 'twirl', false)
  else if (current === 'picture2-slide') drawPicture(ctx, width, height, sample, state, time, 'slide', false)
  else if (current === 'psych-upcuber') drawPsychedelia(ctx, width, height, sample, state, time, 'upcuber', meta.title, meta.artist)
  else if (current === 'psych-ribbons') drawPsychedelia(ctx, width, height, sample, state, time, 'ribbons', meta.title, meta.artist)
  else if (current === 'psych-hypno') drawPsychedelia(ctx, width, height, sample, state, time, 'hypno', meta.title, meta.artist)
  else if (current === 'psych-giger') drawPsychedelia(ctx, width, height, sample, state, time, 'giger', meta.title, meta.artist)
  else if (current === 'psych-distort') drawPsychedelia(ctx, width, height, sample, state, time, 'distort', meta.title, meta.artist)
  else if (current === 'psych-bubbles') drawPsychedelia(ctx, width, height, sample, state, time, 'bubbles', meta.title, meta.artist)
  else if (current === 'psych-album3d') drawPsychedelia(ctx, width, height, sample, state, time, 'album3d', meta.title, meta.artist)
  else if (current === 'dungeon-dark') drawDungeon(ctx, width, height, sample, state, time, false)
  else if (current === 'dungeon-torch') drawDungeon(ctx, width, height, sample, state, time, true)
  else if (current === 'grind-floor') drawGrind(ctx, width, height, sample, time)
  else if (current === 'tunes-notes') drawTunes(ctx, width, height, sample, state)
  else if (current === 't3-tunnel') drawT3(ctx, width, height, sample, state, time)
  else if (current === 'softy-winter') drawSofty(ctx, width, height, sample, state, time)
  else if (current === 'winter-yule') drawYule(ctx, width, height, sample, time)
  else if (current === 'winter-snow') drawWinterSnow(ctx, width, height, sample, state)
  else drawPicture(ctx, width, height, sample, state, time, 'zoom', true)
}
