import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons', 'office')
mkdirSync(root, { recursive: true })

function crc32(buf) {
  let crc = 0xffffffff
  for (const byte of buf) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const name = Buffer.from(type)
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([len, name, data, crc])
}

function png(size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = paint(x, y, size)
      const i = y * (size * 4 + 1) + 1 + x * 4
      raw[i] = r
      raw[i + 1] = g
      raw[i + 2] = b
      raw[i + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function inRect(x, y, l, t, r, b) {
  return x >= l && x <= r && y >= t && y <= b
}

const icons = {
  redator: (x, y, s) => {
    if (inRect(x, y, 14, 6, 48, 58)) {
      if (x > 40 && y < 16) return [180, 200, 220, 255]
      if (y > 18 && y < 22 && x > 20 && x < 42) return [47, 84, 150, 255]
      if (y > 28 && y < 31 && x > 20 && x < 40) return [90, 110, 140, 255]
      if (y > 36 && y < 39 && x > 20 && x < 38) return [90, 110, 140, 255]
      return [245, 248, 252, 255]
    }
    if (inRect(x, y, 10, 10, 20, 54)) return [46, 117, 182, 255]
    return [0, 0, 0, 0]
  },
  planilha: (x, y) => {
    if (!inRect(x, y, 8, 8, 56, 56)) return [0, 0, 0, 0]
    if (x < 16 || y < 16) return [33, 115, 70, 255]
    const gx = Math.floor((x - 16) / 10)
    const gy = Math.floor((y - 16) / 10)
    return (gx + gy) % 2 === 0 ? [226, 239, 218, 255] : [198, 224, 180, 255]
  },
  apresentacao: (x, y) => {
    if (inRect(x, y, 8, 12, 56, 46)) {
      if (inRect(x, y, 12, 16, 52, 42)) return [255, 242, 230, 255]
      return [196, 89, 17, 255]
    }
    if (inRect(x, y, 28, 46, 36, 56)) return [120, 60, 20, 255]
    return [0, 0, 0, 0]
  },
  caderno: (x, y) => {
    if (inRect(x, y, 12, 6, 52, 58)) {
      if (x < 20) return [112, 48, 160, 255]
      if (y > 16 && y < 19 && x > 26 && x < 46) return [112, 48, 160, 255]
      return [248, 242, 252, 255]
    }
    return [0, 0, 0, 0]
  },
  tabelas: (x, y) => {
    if (!inRect(x, y, 8, 10, 56, 54)) return [0, 0, 0, 0]
    if (y < 20) return [15, 110, 120, 255]
    if ((x - 8) % 16 < 1 || (y - 20) % 11 < 1) return [15, 110, 120, 255]
    return [232, 246, 246, 255]
  },
}

for (const [name, paint] of Object.entries(icons)) {
  writeFileSync(join(root, `${name}.png`), png(64, paint))
}
console.log('office icons written')
