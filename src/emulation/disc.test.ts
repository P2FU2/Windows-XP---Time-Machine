import { describe, expect, it } from 'vitest'
import { prepareDiscImage } from './disc'

function setBoth32(bytes: Uint8Array, offset: number, value: number): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  view.setUint32(offset, value, true)
  view.setUint32(offset + 4, value, false)
}

function writeDirRecord(target: Uint8Array, offset: number, lba: number, size: number, flags: number, name: Uint8Array): number {
  const length = 33 + name.length + (name.length % 2 === 0 ? 1 : 0)
  target[offset] = length
  setBoth32(target, offset + 2, lba)
  setBoth32(target, offset + 10, size)
  target[offset + 25] = flags
  target[offset + 32] = name.length
  target.set(name, offset + 33)
  return length
}

function makeIso(baseLba = 0): Uint8Array {
  const sectors = 20
  const iso = new Uint8Array(sectors * 2048)
  const pvd = iso.subarray(16 * 2048, 17 * 2048)
  pvd[0] = 1
  pvd.set(new TextEncoder().encode('CD001'), 1)
  pvd[6] = 1
  pvd.set(new TextEncoder().encode('TESTVOL                         '), 40)
  setBoth32(pvd, 80, sectors)
  const view = new DataView(pvd.buffer, pvd.byteOffset, pvd.byteLength)
  view.setUint16(128, 2048, true)
  view.setUint16(130, 2048, false)
  writeDirRecord(pvd, 156, 18 + baseLba, 2048, 2, new Uint8Array([0]))

  const term = iso.subarray(17 * 2048, 18 * 2048)
  term[0] = 255
  term.set(new TextEncoder().encode('CD001'), 1)
  term[6] = 1

  const root = iso.subarray(18 * 2048, 19 * 2048)
  let cursor = 0
  cursor += writeDirRecord(root, cursor, 18 + baseLba, 2048, 2, new Uint8Array([0]))
  cursor += writeDirRecord(root, cursor, 18 + baseLba, 2048, 2, new Uint8Array([1]))
  writeDirRecord(root, cursor, 19 + baseLba, 5, 0, new TextEncoder().encode('HELLO.TXT;1'))
  iso.set(new TextEncoder().encode('HELLO'), 19 * 2048)
  return iso
}

function wrapMdx(iso: Uint8Array, stride: number, userOffset: number): Uint8Array {
  const header = new Uint8Array(64)
  header.set(new TextEncoder().encode('MEDIA DESCRIPTOR'), 0)
  header[16] = 2
  const sectors = iso.length / 2048
  const body = new Uint8Array(sectors * stride)
  for (let i = 0; i < sectors; i++) {
    body.set(iso.subarray(i * 2048, i * 2048 + 2048), i * stride + userOffset)
  }
  const out = new Uint8Array(header.length + body.length)
  out.set(header, 0)
  out.set(body, header.length)
  return out
}

async function blobText(blob: Blob, start: number, length: number): Promise<string> {
  const slice = blob.slice(start, start + length)
  if (typeof slice.arrayBuffer === 'function') return new TextDecoder().decode(await slice.arrayBuffer())
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(slice)
  })
  return new TextDecoder().decode(buffer)
}

describe('disc image conversion', () => {
  it('keeps a cooked ISO and reads the volume id', async () => {
    const iso = makeIso()
    const prepared = await prepareDiscImage(new Blob([iso.slice().buffer]))
    expect(prepared.volumeId).toBe('TESTVOL')
    expect(prepared.sectorCount).toBe(20)
    expect(await blobText(prepared.iso, 19 * 2048, 5)).toBe('HELLO')
  })

  it('converts an MDX image with 2336-byte sectors into a mountable ISO', async () => {
    const mdx = wrapMdx(makeIso(), 2336, 264)
    const prepared = await prepareDiscImage(new Blob([mdx.slice().buffer]))
    expect(prepared.volumeId).toBe('TESTVOL')
    expect(await blobText(prepared.iso, 0x8001, 5)).toBe('CD001')
    expect(await blobText(prepared.iso, 19 * 2048, 5)).toBe('HELLO')
  })

  it('relocates absolute CD-Extra LBAs so the root directory stays reachable', async () => {
    const iso = makeIso(124731)
    const mdx = wrapMdx(iso, 2336, 264)
    const prepared = await prepareDiscImage(new Blob([mdx.slice().buffer]))
    const root = new Uint8Array(
      typeof prepared.iso.arrayBuffer === 'function'
        ? await prepared.iso.slice(18 * 2048, 19 * 2048).arrayBuffer()
        : await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result as ArrayBuffer)
            reader.onerror = () => reject(reader.error)
            reader.readAsArrayBuffer(prepared.iso.slice(18 * 2048, 19 * 2048))
          }),
    )
    const view = new DataView(root.buffer, root.byteOffset, root.byteLength)
    expect(view.getUint32(2, true)).toBe(18)
    expect(await blobText(prepared.iso, 19 * 2048, 5)).toBe('HELLO')
  })
})
