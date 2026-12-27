interface IconDirEntry {
  width: number
  height: number
  colors: number
  planes: number
  bitCount: number
  bytes: number
  offset: number
}

function u16(view: DataView, offset: number): number {
  return view.getUint16(offset, true)
}

function u32(view: DataView, offset: number): number {
  return view.getUint32(offset, true)
}

function rvaToOffset(view: DataView, rva: number, sections: { va: number; raw: number; size: number }[]): number | null {
  for (const section of sections) {
    if (rva >= section.va && rva < section.va + Math.max(section.size, 1)) return section.raw + (rva - section.va)
  }
  return rva < view.byteLength ? rva : null
}

function readSections(view: DataView, pe: number): { va: number; raw: number; size: number }[] {
  const count = u16(view, pe + 6)
  const optional = u16(view, pe + 20)
  const start = pe + 24 + optional
  const sections = []
  for (let i = 0; i < count; i += 1) {
    const at = start + i * 40
    sections.push({ va: u32(view, at + 12), size: u32(view, at + 16), raw: u32(view, at + 20) })
  }
  return sections
}

function resourceDir(view: DataView, base: number, offset: number): { id: number; data: number; dir: boolean }[] {
  const named = u16(view, base + offset + 12)
  const ids = u16(view, base + offset + 14)
  const entries = []
  for (let i = 0; i < named + ids; i += 1) {
    const at = base + offset + 16 + i * 8
    const name = u32(view, at)
    const data = u32(view, at + 4)
    entries.push({ id: name & 0xffff, data: data & 0x7fffffff, dir: (data & 0x80000000) !== 0 })
  }
  return entries
}

function findResource(view: DataView, base: number, typeId: number, nameId?: number): { offset: number; size: number } | null {
  return listResources(view, base, typeId).find((entry) => nameId == null || entry.id === nameId) ?? null
}

function listResources(view: DataView, base: number, typeId: number): { id: number; offset: number; size: number }[] {
  const types = resourceDir(view, base, 0)
  const type = types.find((entry) => entry.dir && entry.id === typeId)
  if (!type) return []
  const names = resourceDir(view, base, type.data)
  const out: { id: number; offset: number; size: number }[] = []
  for (const name of names) {
    const langs = name.dir ? resourceDir(view, base, name.data) : [name]
    const leaf = langs[0]
    if (!leaf || leaf.dir) continue
    out.push({ id: name.id, offset: u32(view, base + leaf.data), size: u32(view, base + leaf.data + 4) })
  }
  return out
}

function paletteColor(bytes: Uint8Array, paletteOffset: number, index: number): [number, number, number] {
  const pal = paletteOffset + index * 4
  return [bytes[pal + 2] ?? 0, bytes[pal + 1] ?? 0, bytes[pal] ?? 0]
}

function dibToImageData(bytes: Uint8Array): ImageData | null {
  if (bytes.length < 40) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const header = u32(view, 0)
  if (header < 40) return null
  const width = view.getInt32(4, true)
  const height = Math.abs(view.getInt32(8, true)) / 2
  const bitCount = u16(view, 14)
  if (width <= 0 || height <= 0 || width > 256 || height > 256) return null
  if (![1, 4, 8, 24, 32].includes(bitCount)) return null
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (!canvas) return null
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const image = ctx.createImageData(width, height)
  const paletteOffset = header
  const rowSize = Math.floor((bitCount * width + 31) / 32) * 4
  const xorOffset = header + (bitCount <= 8 ? (1 << bitCount) * 4 : 0)
  const andRow = Math.floor((width + 31) / 32) * 4
  const andOffset = xorOffset + rowSize * height
  for (let y = 0; y < height; y += 1) {
    const srcY = height - 1 - y
    for (let x = 0; x < width; x += 1) {
      const dest = (y * width + x) * 4
      if (bitCount === 32) {
        const at = xorOffset + srcY * rowSize + x * 4
        image.data[dest] = bytes[at + 2] ?? 0
        image.data[dest + 1] = bytes[at + 1] ?? 0
        image.data[dest + 2] = bytes[at] ?? 0
        image.data[dest + 3] = bytes[at + 3] ?? 255
      } else if (bitCount === 24) {
        const at = xorOffset + srcY * rowSize + x * 3
        image.data[dest] = bytes[at + 2] ?? 0
        image.data[dest + 1] = bytes[at + 1] ?? 0
        image.data[dest + 2] = bytes[at] ?? 0
        image.data[dest + 3] = 255
      } else {
        let index = 0
        if (bitCount === 8) index = bytes[xorOffset + srcY * rowSize + x] ?? 0
        else if (bitCount === 4) {
          const packed = bytes[xorOffset + srcY * rowSize + (x >> 1)] ?? 0
          index = (x & 1) === 0 ? packed >> 4 : packed & 0x0f
        } else {
          const packed = bytes[xorOffset + srcY * rowSize + (x >> 3)] ?? 0
          index = (packed >> (7 - (x & 7))) & 1
        }
        const [r, g, b] = paletteColor(bytes, paletteOffset, index)
        image.data[dest] = r
        image.data[dest + 1] = g
        image.data[dest + 2] = b
        image.data[dest + 3] = 255
      }
      if (bitCount !== 32 && andOffset + srcY * andRow < bytes.length) {
        const mask = bytes[andOffset + srcY * andRow + (x >> 3)] ?? 0
        if ((mask & (0x80 >> (x & 7))) !== 0) image.data[dest + 3] = 0
      }
    }
  }
  return image
}

export function extractPeIconPng(buffer: ArrayBuffer): Promise<Blob | null> {
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 64 || bytes[0] !== 0x4d || bytes[1] !== 0x5a) return Promise.resolve(null)
  const view = new DataView(buffer)
  const pe = u32(view, 0x3c)
  if (pe + 24 >= bytes.length || u32(view, pe) !== 0x4550) return Promise.resolve(null)
  const magic = u16(view, pe + 24)
  const dd = magic === 0x20b ? pe + 24 + 112 : pe + 24 + 96
  const resourceRva = u32(view, dd + 16)
  if (!resourceRva) return Promise.resolve(null)
  const sections = readSections(view, pe)
  const resourceOff = rvaToOffset(view, resourceRva, sections)
  if (resourceOff == null) return Promise.resolve(null)
  const groups = listResources(view, resourceOff, 14)
  if (!groups.length) return Promise.resolve(null)
  const icons: IconDirEntry[] = []
  for (const group of groups) {
    const groupOff = rvaToOffset(view, group.offset, sections)
    if (groupOff == null) continue
    const count = u16(view, groupOff + 4)
    for (let i = 0; i < count; i += 1) {
      const at = groupOff + 6 + i * 14
      icons.push({
        width: bytes[at] || 256,
        height: bytes[at + 1] || 256,
        colors: bytes[at + 2],
        planes: u16(view, at + 4),
        bitCount: u16(view, at + 6),
        bytes: u32(view, at + 8),
        offset: u16(view, at + 12),
      })
    }
  }
  icons.sort((a, b) => b.width * b.bitCount - a.width * a.bitCount)
  for (const chosen of icons) {
    const iconRes = findResource(view, resourceOff, 3, chosen.offset)
    if (!iconRes) continue
    const iconOff = rvaToOffset(view, iconRes.offset, sections)
    if (iconOff == null) continue
    const slice = bytes.subarray(iconOff, iconOff + iconRes.size)
    if (slice[0] === 0x89 && slice[1] === 0x50 && slice[2] === 0x4e && slice[3] === 0x47) {
      return Promise.resolve(new Blob([slice], { type: 'image/png' }))
    }
    const image = dibToImageData(slice)
    if (!image) continue
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    ctx.putImageData(image, 0, 0)
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'))
  }
  return Promise.resolve(null)
}

export function isPeExecutable(buffer: ArrayBuffer): boolean {
  const bytes = new Uint8Array(buffer)
  return bytes.length > 64 && bytes[0] === 0x4d && bytes[1] === 0x5a
}
