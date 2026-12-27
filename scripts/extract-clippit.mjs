import { deflateSync } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const acsPath = process.argv[2] || join(root, 'local', 'clippitMS', 'CLIPPIT.ACS')
const outDir = join(root, 'public', 'clippy')
const data = readFileSync(acsPath)

function u8(offset) {
  return data[offset]
}
function u16(offset) {
  return data.readUInt16LE(offset)
}
function i16(offset) {
  return data.readInt16LE(offset)
}
function u32(offset) {
  return data.readUInt32LE(offset)
}
function locator(offset) {
  return { offset: u32(offset), size: u32(offset + 4) }
}
function acsString(offset) {
  const count = u32(offset)
  const bytes = count * 2
  const text = data.subarray(offset + 4, offset + 4 + bytes).toString('utf16le')
  return { text, size: 4 + bytes + (count ? 2 : 0) }
}

function decompressSack(input, dstSize) {
  if (input.length < 7 || input[0] !== 0 || input[input.length - 6] !== 0xff) {
    throw new Error('bloco compactado inválido')
  }
  const bits = []
  for (const byte of input) {
    for (let i = 0; i < 8; i += 1) bits.push((byte >> i) & 1)
  }
  const dst = Buffer.alloc(dstSize)
  let src = 8
  let ip = 0
  const take = (count) => {
    let value = 0
    for (let i = 0; i < count; i += 1) {
      value |= bits[src] << i
      src += 1
    }
    return value
  }
  while (src < bits.length && ip < dstSize) {
    if (!bits[src]) {
      src += 1
      dst[ip] = take(8)
      ip += 1
      continue
    }
    src += 1
    let ones = 0
    while (ones < 3 && bits[src]) {
      src += 1
      ones += 1
    }
    if (ones < 3) src += 1
    const bitCount = [6, 9, 12, 20][ones]
    let offset = take(bitCount)
    if (bitCount === 20 && offset === 0xfffff) break
    offset += [1, 65, 577, 4673][ones]
    let length = 2
    if (bitCount === 20) length += 1
    let extra = 0
    while (extra < 12 && bits[src]) {
      src += 1
      extra += 1
    }
    if (extra === 12) throw new Error('fluxo compactado inválido')
    src += 1
    if (extra) length += take(extra) + (1 << extra) - 1
    for (let i = 0; i < length; i += 1) {
      dst[ip] = dst[ip - offset]
      ip += 1
    }
  }
  return dst
}

function parseCharacter(offset) {
  let cursor = offset
  const minor = u16(cursor)
  const major = u16(cursor + 2)
  cursor += 4
  const localized = locator(cursor)
  cursor += 8
  cursor += 16
  const width = u16(cursor)
  const height = u16(cursor + 2)
  cursor += 4
  const transparent = u8(cursor)
  cursor += 1
  const flags = u32(cursor)
  cursor += 4
  cursor += 4
  const voiceEnabled = Boolean(flags & (1 << 5))
  const balloonEnabled = Boolean(flags & (1 << 9))
  if (voiceEnabled) {
    cursor += 32
    const extra = u8(cursor + 6)
    cursor += 7
    if (extra & 1) {
      cursor += 2
      const dialect = acsString(cursor)
      cursor += dialect.size
      cursor += 4
      const style = acsString(cursor)
      cursor += style.size
    }
  }
  if (balloonEnabled) {
    cursor += 2 + 12
    const font = acsString(cursor)
    cursor += font.size + 10
  }
  const paletteCount = u32(cursor)
  cursor += 4
  const palette = []
  for (let i = 0; i < paletteCount; i += 1) {
    palette.push([u8(cursor), u8(cursor + 1), u8(cursor + 2)])
    cursor += 4
  }
  const tray = u8(cursor)
  cursor += 1
  if (tray) {
    const mono = u32(cursor)
    cursor += 4 + mono
    const color = u32(cursor)
    cursor += 4 + color
  }
  const locales = []
  let loc = localized.offset
  const localeCount = u16(loc)
  loc += 2
  for (let i = 0; i < localeCount; i += 1) {
    const lang = u16(loc)
    loc += 2
    const name = acsString(loc)
    loc += name.size
    const desc = acsString(loc)
    loc += desc.size
    const extra = acsString(loc)
    loc += extra.size
    locales.push({ lang, name: name.text, desc: desc.text, extra: extra.text })
  }
  return { major, minor, width, height, transparent, flags, palette, locales }
}

function parseAnimations(offset) {
  const count = u32(offset)
  let cursor = offset + 4
  const animations = []
  for (let i = 0; i < count; i += 1) {
    const name = acsString(cursor)
    cursor += name.size
    const loc = locator(cursor)
    cursor += 8
    animations.push({ name: name.text, ...parseAnimationData(loc.offset) })
  }
  return animations
}

function parseAnimationData(offset) {
  let cursor = offset
  const name = acsString(cursor)
  cursor += name.size
  const transition = u8(cursor)
  cursor += 1
  const ret = acsString(cursor)
  cursor += ret.size
  const frameCount = u16(cursor)
  cursor += 2
  const frames = []
  for (let i = 0; i < frameCount; i += 1) {
    const imageCount = u16(cursor)
    cursor += 2
    const images = []
    for (let n = 0; n < imageCount; n += 1) {
      images.push({ index: u32(cursor), x: i16(cursor + 4), y: i16(cursor + 6) })
      cursor += 8
    }
    const audio = u16(cursor)
    const duration = u16(cursor + 2)
    const exitTo = i16(cursor + 4)
    cursor += 6
    const branchCount = u8(cursor)
    cursor += 1
    const branches = []
    for (let n = 0; n < branchCount; n += 1) {
      branches.push({ frame: u16(cursor), chance: u16(cursor + 2) })
      cursor += 4
    }
    const overlayCount = u8(cursor)
    cursor += 1
    for (let n = 0; n < overlayCount; n += 1) {
      cursor += 2
      cursor += 2
      cursor += 1
      const region = u8(cursor)
      cursor += 1
      cursor += 8
      if (region) {
        const size = u32(cursor)
        cursor += 4 + size
      }
    }
    frames.push({ images, audio, duration, exitTo, branches })
  }
  return { transition, returnAnimation: ret.text, frames }
}

function parseImages(offset) {
  const count = u32(offset)
  let cursor = offset + 4
  const images = []
  for (let i = 0; i < count; i += 1) {
    const loc = locator(cursor)
    cursor += 12
    images.push(parseImage(loc.offset))
  }
  return images
}

function parseImage(offset) {
  let cursor = offset + 1
  const width = u16(cursor)
  const height = u16(cursor + 2)
  cursor += 4
  const compressed = Boolean(u8(cursor))
  cursor += 1
  const size = u32(cursor)
  cursor += 4
  let pixels = data.subarray(cursor, cursor + size)
  cursor += size
  const stride = (width + 3) & ~3
  if (compressed) pixels = decompressSack(pixels, stride * height)
  return { width, height, stride, pixels }
}

function parseAudio(offset) {
  const count = u32(offset)
  let cursor = offset + 4
  const clips = []
  for (let i = 0; i < count; i += 1) {
    const loc = locator(cursor)
    cursor += 12
    clips.push(data.subarray(loc.offset, loc.offset + loc.size))
  }
  return clips
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, payload) {
  const body = Buffer.concat([Buffer.from(type), payload])
  const out = Buffer.alloc(12 + payload.length)
  out.writeUInt32BE(payload.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), 8 + payload.length)
  return out
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function blit(dest, destW, destH, image, palette, transparent, dx, dy, bottomUp) {
  for (let y = 0; y < image.height; y += 1) {
    const srcY = bottomUp ? image.height - 1 - y : y
    for (let x = 0; x < image.width; x += 1) {
      const index = image.pixels[srcY * image.stride + x]
      if (index === transparent) continue
      const px = dx + x
      const py = dy + y
      if (px < 0 || py < 0 || px >= destW || py >= destH) continue
      const color = palette[index] || [0, 0, 0]
      const at = (py * destW + px) * 4
      dest[at] = color[0]
      dest[at + 1] = color[1]
      dest[at + 2] = color[2]
      dest[at + 3] = 255
    }
  }
}

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

if (u32(0) !== 0xabcdabc3) throw new Error('CLIPPIT.ACS inválido')
const character = parseCharacter(locator(4).offset)
const animations = parseAnimations(locator(12).offset)
const images = parseImages(locator(20).offset)
const audio = parseAudio(locator(28).offset)

mkdirSync(outDir, { recursive: true })
mkdirSync(join(outDir, 'sounds'), { recursive: true })

const bottomUp = process.argv.includes('--top-down') ? false : true
const manifest = {
  width: character.width,
  height: character.height,
  name: character.locales.find((item) => item.lang === 1046)?.name || 'Clip',
  description: character.locales.find((item) => item.lang === 1046)?.desc || '',
  extra: character.locales.find((item) => item.lang === 1046)?.extra || '',
  locales: character.locales,
  animations: {},
}

for (const animation of animations) {
  const sheetW = character.width * Math.max(1, animation.frames.length)
  const sheetH = character.height
  const rgba = Buffer.alloc(sheetW * sheetH * 4)
  animation.frames.forEach((frame, frameIndex) => {
    const canvas = Buffer.alloc(character.width * character.height * 4)
    for (let i = frame.images.length - 1; i >= 0; i -= 1) {
      const piece = frame.images[i]
      const image = images[piece.index]
      if (!image) continue
      blit(canvas, character.width, character.height, image, character.palette, character.transparent, piece.x, piece.y, bottomUp)
    }
    for (let y = 0; y < character.height; y += 1) {
      canvas.copy(rgba, (y * sheetW + frameIndex * character.width) * 4, y * character.width * 4, (y + 1) * character.width * 4)
    }
  })
  const file = `${slug(animation.name)}-sheet.png`
  writeFileSync(join(outDir, file), encodePng(sheetW, sheetH, rgba))
  manifest.animations[animation.name] = {
    src: `/clippy/${file}`,
    frames: animation.frames.map((frame) => ({
      duration: Math.max(1, frame.duration) * 10,
      audio: frame.audio === 0xffff ? null : frame.audio,
      branches: frame.branches,
      exitTo: frame.exitTo,
    })),
    returnAnimation: animation.returnAnimation,
    transition: animation.transition,
  }
}

audio.forEach((clip, index) => {
  if (clip.length > 12 && clip.subarray(0, 4).toString() === 'RIFF') {
    writeFileSync(join(outDir, 'sounds', `${index}.wav`), clip)
  }
})

writeFileSync(join(outDir, 'agent.json'), JSON.stringify(manifest))
writeFileSync(
  join(root, 'local', 'clippitMS', 'extract-report.json'),
  JSON.stringify(
    {
      character: {
        width: character.width,
        height: character.height,
        transparent: character.transparent,
        palette: character.palette.length,
        locales: character.locales,
      },
      animations: animations.map((item) => ({ name: item.name, frames: item.frames.length, returnAnimation: item.returnAnimation })),
      images: images.length,
      audio: audio.length,
      wav: audio.filter((clip) => clip.subarray(0, 4).toString() === 'RIFF').length,
    },
    null,
    2,
  ),
)

console.log(`animations=${animations.length} images=${images.length} audio=${audio.length} size=${character.width}x${character.height}`)
