const ISO_SECTOR = 2048
const PVD_LBA = 16

export interface DiscPrepareResult {
  iso: Blob
  volumeId: string
  sectorCount: number
  windowsInstaller: boolean
  bootable: boolean
  limitations: string
}

async function blobBytes(file: Blob, start?: number, end?: number): Promise<Uint8Array> {
  const slice = start === undefined ? file : file.slice(start, end)
  if (typeof slice.arrayBuffer === 'function') return new Uint8Array(await slice.arrayBuffer())
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler o arquivo'))
    reader.readAsArrayBuffer(slice)
  })
  return new Uint8Array(buffer)
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  return new TextDecoder('latin1').decode(bytes.subarray(start, start + length)).replace(/\0/g, ' ').trim()
}

function findBytes(haystack: Uint8Array, needle: Uint8Array, from = 0): number {
  outer: for (let i = from; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer
    }
    return i
  }
  return -1
}

const PVD_SIG = new Uint8Array([0x01, 0x43, 0x44, 0x30, 0x30, 0x31])

async function findSignature(file: Blob, signature: Uint8Array, start = 0): Promise<number> {
  const chunkSize = 1024 * 1024
  let offset = start
  let prev = new Uint8Array(0)
  while (offset < file.size) {
    const chunk = await blobBytes(file, offset, Math.min(file.size, offset + chunkSize))
    const buf = new Uint8Array(prev.length + chunk.length)
    buf.set(prev, 0)
    buf.set(chunk, prev.length)
    const found = findBytes(buf, signature)
    if (found >= 0) return offset - prev.length + found
    prev = buf.subarray(Math.max(0, buf.length - (signature.length - 1)))
    offset += chunk.length
  }
  return -1
}

function u32le(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, true)
}

function u32be(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, false)
}

function setU32le(bytes: Uint8Array, offset: number, value: number): void {
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint32(offset, value, true)
}

function setU32be(bytes: Uint8Array, offset: number, value: number): void {
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint32(offset, value, false)
}

function sectorView(iso: Uint8Array, lba: number): Uint8Array {
  return iso.subarray(lba * ISO_SECTOR, lba * ISO_SECTOR + ISO_SECTOR)
}

async function detectGeometry(file: Blob): Promise<{ stride: number; userOffset: number; iso0: number; pvd: number }> {
  const pvd = await findSignature(file, PVD_SIG)
  if (pvd < 0) throw new Error('Não encontrei um sistema de arquivos ISO9660 nesta imagem')
  const svd = await findSignature(file, new Uint8Array([0x02, 0x43, 0x44, 0x30, 0x30, 0x31]), pvd + 6)
  const term = await findSignature(file, new Uint8Array([0xff, 0x43, 0x44, 0x30, 0x30, 0x31]), pvd + 6)
  const next = svd >= 0 ? svd : term
  const stride = next > pvd ? next - pvd : ISO_SECTOR
  if (stride < ISO_SECTOR || stride > 2448) throw new Error('Tamanho de setor da imagem de disco não reconhecido')
  const userOffset = pvd % stride
  const blockStart = pvd - userOffset
  const iso0 = blockStart - PVD_LBA * stride
  if (iso0 < 0) throw new Error('A imagem de disco está incompleta')
  return { stride, userOffset, iso0, pvd }
}

async function extractCookedIso(file: Blob, geometry: { stride: number; userOffset: number; iso0: number }): Promise<Uint8Array> {
  const pvd = await blobBytes(file, geometry.iso0 + PVD_LBA * geometry.stride + geometry.userOffset, geometry.iso0 + PVD_LBA * geometry.stride + geometry.userOffset + ISO_SECTOR)
  const sectorCount = u32le(pvd, 80) || u32be(pvd, 84)
  if (!sectorCount || sectorCount > 2_000_000) throw new Error('Tamanho do volume ISO inválido')
  const iso = new Uint8Array(sectorCount * ISO_SECTOR)
  const batch = 32
  for (let lba = 0; lba < sectorCount; lba += batch) {
    const count = Math.min(batch, sectorCount - lba)
    const start = geometry.iso0 + lba * geometry.stride
    const end = geometry.iso0 + (lba + count - 1) * geometry.stride + geometry.userOffset + ISO_SECTOR
    if (end > file.size) throw new Error('A imagem de disco terminou antes do volume ISO')
    const raw = await blobBytes(file, start, end)
    for (let i = 0; i < count; i++) {
      const src = i * geometry.stride + geometry.userOffset
      iso.set(raw.subarray(src, src + ISO_SECTOR), (lba + i) * ISO_SECTOR)
    }
  }
  return iso
}

function findRelativeRoot(iso: Uint8Array, absoluteRoot: number): number {
  const sectors = iso.length / ISO_SECTOR
  for (let lba = 0; lba < sectors; lba++) {
    const sector = sectorView(iso, lba)
    if (sector[0] >= 34 && sector[32] === 1 && sector[33] === 0 && u32le(sector, 2) === absoluteRoot) return lba
  }
  return -1
}

function relocateLba(value: number, base: number): number {
  if (value < base) return value
  return value - base
}

function patchBothEndian(bytes: Uint8Array, leOffset: number, base: number): void {
  const current = u32le(bytes, leOffset)
  const next = relocateLba(current, base)
  setU32le(bytes, leOffset, next)
  setU32be(bytes, leOffset + 4, next)
}

function patchDirectory(iso: Uint8Array, lba: number, size: number, base: number, visited: Set<number>): void {
  if (visited.has(lba) || lba < 0 || lba * ISO_SECTOR >= iso.length) return
  visited.add(lba)
  const length = Math.max(size, ISO_SECTOR)
  let offset = 0
  while (offset < length) {
    const abs = lba * ISO_SECTOR + offset
    if (abs >= iso.length) break
    const recLen = iso[abs]
    if (!recLen) {
      offset = (Math.floor(offset / ISO_SECTOR) + 1) * ISO_SECTOR
      continue
    }
    if (abs + recLen > iso.length) break
    const extent = u32le(iso, abs + 2)
    const dataSize = u32le(iso, abs + 10)
    const flags = iso[abs + 25]
    const nameLen = iso[abs + 32]
    const name0 = iso[abs + 33]
    patchBothEndian(iso, abs + 2, base)
    const nextExtent = u32le(iso, abs + 2)
    if ((flags & 2) && !(nameLen === 1 && (name0 === 0 || name0 === 1))) {
      patchDirectory(iso, nextExtent, dataSize, base, visited)
    } else if (nameLen === 1 && name0 === 0) {
      patchDirectory(iso, nextExtent, dataSize, base, visited)
    }
    offset += recLen
    void extent
  }
}

function patchPathTable(iso: Uint8Array, lba: number, size: number, base: number, littleEndian: boolean): void {
  if (lba < 0 || lba * ISO_SECTOR >= iso.length) return
  let offset = 0
  const start = lba * ISO_SECTOR
  while (offset + 8 <= size && start + offset + 8 <= iso.length) {
    const nameLen = iso[start + offset]
    if (!nameLen) break
    const lbaOffset = start + offset + 2
    const current = littleEndian ? u32le(iso, lbaOffset) : u32be(iso, lbaOffset)
    const next = relocateLba(current, base)
    if (littleEndian) setU32le(iso, lbaOffset, next)
    else setU32be(iso, lbaOffset, next)
    offset += 8 + nameLen + (nameLen % 2)
  }
}

function patchVolumeDescriptor(iso: Uint8Array, lba: number, base: number): void {
  const sector = sectorView(iso, lba)
  const root = u32le(sector, 158)
  patchBothEndian(iso, lba * ISO_SECTOR + 158, base)
  const pathL = u32le(sector, 140)
  const pathLOpt = u32le(sector, 144)
  const pathM = u32be(sector, 148)
  const pathMOpt = u32be(sector, 152)
  if (pathL) setU32le(iso, lba * ISO_SECTOR + 140, relocateLba(pathL, base))
  if (pathLOpt) setU32le(iso, lba * ISO_SECTOR + 144, relocateLba(pathLOpt, base))
  if (pathM) setU32be(iso, lba * ISO_SECTOR + 148, relocateLba(pathM, base))
  if (pathMOpt) setU32be(iso, lba * ISO_SECTOR + 152, relocateLba(pathMOpt, base))
  const rootSize = u32le(sector, 166)
  const visited = new Set<number>()
  patchDirectory(iso, relocateLba(root, base), rootSize, base, visited)
  if (pathL) patchPathTable(iso, relocateLba(pathL, base), u32le(sector, 132), base, true)
  if (pathM) patchPathTable(iso, relocateLba(pathM, base), u32be(sector, 136), base, false)
}

function normalizeIsoLbas(iso: Uint8Array): void {
  const pvd = sectorView(iso, PVD_LBA)
  if (readAscii(pvd, 1, 5) !== 'CD001') throw new Error('ISO9660 inválido depois da conversão')
  const volumeSectors = u32le(pvd, 80)
  const rootLba = u32le(pvd, 158)
  if (rootLba < volumeSectors) return
  const relativeRoot = findRelativeRoot(iso, rootLba)
  if (relativeRoot < 0) throw new Error('Não encontrei o diretório raiz da imagem')
  const base = rootLba - relativeRoot
  if (base <= 0) return
  patchVolumeDescriptor(iso, PVD_LBA, base)
  for (let lba = 17; lba < 32 && lba < volumeSectors; lba++) {
    const type = iso[lba * ISO_SECTOR]
    if (type === 2) patchVolumeDescriptor(iso, lba, base)
    if (type === 255) break
  }
}

function inspectCookedIso(iso: Uint8Array): { volumeId: string; windowsInstaller: boolean; bootable: boolean } {
  const pvd = sectorView(iso, PVD_LBA)
  const volumeId = readAscii(pvd, 40, 32)
  const bootable = findBytes(iso.subarray(0, Math.min(iso.length, 64 * ISO_SECTOR)), new TextEncoder().encode('EL TORITO')) >= 0
  const rootLba = u32le(pvd, 158)
  const rootSize = u32le(pvd, 166)
  let windowsInstaller = false
  if (rootLba * ISO_SECTOR < iso.length) {
    const root = iso.subarray(rootLba * ISO_SECTOR, Math.min(iso.length, rootLba * ISO_SECTOR + Math.max(rootSize, ISO_SECTOR)))
    const text = new TextDecoder('latin1').decode(root).toUpperCase()
    windowsInstaller = text.includes('AUTORUN') || text.includes('SETUP.EXE') || text.includes('DIRECTX')
  }
  return { volumeId, windowsInstaller, bootable }
}

export async function prepareDiscImage(file: Blob): Promise<DiscPrepareResult> {
  const header = await blobBytes(file, 0, Math.min(file.size, 16))
  const signature = new TextDecoder('latin1').decode(header)
  const looksMdx = signature.startsWith('MEDIA DESCRIPTOR')
  const cookedMarker = file.size > 0x8006 ? await blobBytes(file, 0x8001, 0x8006) : new Uint8Array()
  const alreadyIso = cookedMarker.length === 5 && cookedMarker[0] === 0x43 && cookedMarker[1] === 0x44 && cookedMarker[2] === 0x30 && cookedMarker[3] === 0x30 && cookedMarker[4] === 0x31

  let isoBytes: Uint8Array
  if (alreadyIso && !looksMdx) {
    isoBytes = await blobBytes(file)
    if (isoBytes.length % ISO_SECTOR !== 0) isoBytes = isoBytes.subarray(0, isoBytes.length - (isoBytes.length % ISO_SECTOR))
  } else {
    const geometry = await detectGeometry(file)
    if (geometry.stride === ISO_SECTOR && geometry.userOffset === 0 && geometry.iso0 === 0 && !looksMdx) {
      isoBytes = await blobBytes(file)
    } else {
      isoBytes = await extractCookedIso(file, geometry)
    }
  }

  normalizeIsoLbas(isoBytes)
  const info = inspectCookedIso(isoBytes)
  const limitations = info.windowsInstaller
    ? 'CD de PC convertido para ISO. SETUP.EXE é um programa Windows e não abre sozinho. Este atalho não inicia o ReactOS. Anexe na biblioteca um disco Windows que você possui.'
    : info.bootable
      ? 'ISO montado no v86 a partir do arquivo enviado.'
      : 'ISO montado no v86. Se o disco não for inicializável, anexe um disco de sistema que você possui.'
  return {
    iso: new Blob([isoBytes.slice().buffer], { type: 'application/x-iso9660-image' }),
    volumeId: info.volumeId,
    sectorCount: isoBytes.length / ISO_SECTOR,
    windowsInstaller: info.windowsInstaller,
    bootable: info.bootable,
    limitations,
  }
}

export function isDiscImageName(name: string): boolean {
  return /\.(iso|mdx|mds|img|ima)$/i.test(name)
}
