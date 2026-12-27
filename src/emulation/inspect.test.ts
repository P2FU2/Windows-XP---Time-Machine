import { describe, expect, it } from 'vitest'
import { inspectGameFile, isHttpUrl, listZipNames, listZipNamesFromBlob, matchFileName, matchZipNames } from './inspect'
import { extractZipEntry, listZipEntriesFromBlob } from './zip'

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const value of bytes) {
    crc ^= value
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function makeStoredZip(name: string, content: Uint8Array): ArrayBuffer {
  const encoder = new TextEncoder()
  const nameBytes = encoder.encode(name)
  const crc = crc32(content)
  const local = new Uint8Array(30 + nameBytes.length + content.length)
  const localView = new DataView(local.buffer)
  localView.setUint32(0, 0x04034b50, true)
  localView.setUint16(8, 0, true)
  localView.setUint32(14, crc, true)
  localView.setUint32(18, content.length, true)
  localView.setUint32(22, content.length, true)
  localView.setUint16(26, nameBytes.length, true)
  local.set(nameBytes, 30)
  local.set(content, 30 + nameBytes.length)

  const central = new Uint8Array(46 + nameBytes.length)
  const centralView = new DataView(central.buffer)
  centralView.setUint32(0, 0x02014b50, true)
  centralView.setUint16(10, 0, true)
  centralView.setUint32(16, crc, true)
  centralView.setUint32(20, content.length, true)
  centralView.setUint32(24, content.length, true)
  centralView.setUint16(28, nameBytes.length, true)
  central.set(nameBytes, 46)

  const eocd = new Uint8Array(22)
  const eocdView = new DataView(eocd.buffer)
  eocdView.setUint32(0, 0x06054b50, true)
  eocdView.setUint16(8, 1, true)
  eocdView.setUint16(10, 1, true)
  eocdView.setUint32(12, central.length, true)
  eocdView.setUint32(16, local.length, true)

  const out = new Uint8Array(local.length + central.length + eocd.length)
  out.set(local, 0)
  out.set(central, local.length)
  out.set(eocd, local.length + central.length)
  return out.buffer
}

describe('game file inspection', () => {
  it('maps MDX disc images as convertible ISO installs', () => {
    const match = matchFileName('ORESGATEDOSBICHO.mdx')
    expect(match?.format).toBe('mdx')
    expect(match?.engine).toBe('v86')
    expect(match?.playable).toBe(true)
    expect(match?.limitations).toMatch(/ISO/)
  })

  it('reads ZIP names and detects an inner MDX image', () => {
    const zip = makeStoredZip('ORESGATEDOSBICHO.mdx', new Uint8Array([1, 2, 3, 4]))
    expect(listZipNames(zip)).toEqual(['ORESGATEDOSBICHO.mdx'])
    const match = matchZipNames(listZipNames(zip))
    expect(match?.format).toBe('zip-mdx')
    expect(match?.playable).toBe(true)
  })

  it('inspects a ZIP blob without loading a commercial title into the catalog', async () => {
    const zip = makeStoredZip('homebrew.nes', new Uint8Array([0x4e, 0x45, 0x53, 0x1a]))
    const file = new File([zip], 'homebrew.zip')
    const match = await inspectGameFile(file)
    expect(match.engine).toBe('emulatorjs')
    expect(match.core).toBe('nes')
    expect(match.innerFile).toBe('homebrew.nes')
    expect(await listZipNamesFromBlob(file)).toEqual(['homebrew.nes'])
    expect((await listZipEntriesFromBlob(file))[0]?.name).toBe('homebrew.nes')
    const extractedBlob = await extractZipEntry(file, 'homebrew.nes')
    const extracted = new Uint8Array(
      typeof extractedBlob.arrayBuffer === 'function'
        ? await extractedBlob.arrayBuffer()
        : await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result as ArrayBuffer)
            reader.onerror = () => reject(reader.error)
            reader.readAsArrayBuffer(extractedBlob)
          }),
    )
    expect([...extracted]).toEqual([0x4e, 0x45, 0x53, 0x1a])
  })

  it('accepts only http and https URLs', () => {
    expect(isHttpUrl('https://example.com/jogo')).toBe(true)
    expect(isHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpUrl('/emulation/content/iframe/click.html')).toBe(false)
  })
})
