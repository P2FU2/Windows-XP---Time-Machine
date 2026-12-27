export interface ZipEntry {
  name: string
  compression: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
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

function findSignature(bytes: Uint8Array, signature: number): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let i = bytes.length - 4; i >= 0; i--) {
    if (view.getUint32(i, true) === signature) return i
  }
  return -1
}

function readZip64Extra(extra: Uint8Array, compressedSize: number, uncompressedSize: number, localHeaderOffset: number) {
  const view = new DataView(extra.buffer, extra.byteOffset, extra.byteLength)
  let cursor = 0
  while (cursor + 4 <= extra.length) {
    const id = view.getUint16(cursor, true)
    const size = view.getUint16(cursor + 2, true)
    const data = cursor + 4
    if (id === 0x0001) {
      let offset = data
      let nextUncompressed = uncompressedSize
      let nextCompressed = compressedSize
      let nextLocal = localHeaderOffset
      if (uncompressedSize === 0xffffffff && offset + 8 <= data + size) {
        nextUncompressed = Number(view.getBigUint64(offset, true))
        offset += 8
      }
      if (compressedSize === 0xffffffff && offset + 8 <= data + size) {
        nextCompressed = Number(view.getBigUint64(offset, true))
        offset += 8
      }
      if (localHeaderOffset === 0xffffffff && offset + 8 <= data + size) {
        nextLocal = Number(view.getBigUint64(offset, true))
      }
      return { compressedSize: nextCompressed, uncompressedSize: nextUncompressed, localHeaderOffset: nextLocal }
    }
    cursor += 4 + size
  }
  return { compressedSize, uncompressedSize, localHeaderOffset }
}

export async function listZipEntriesFromBlob(file: Blob): Promise<ZipEntry[]> {
  const tailSize = Math.min(file.size, 22 + 0xffff + 20)
  const tailStart = file.size - tailSize
  const tail = await blobBytes(file, tailStart)
  const eocdInTail = findSignature(tail, 0x06054b50)
  if (eocdInTail < 0) throw new Error('ZIP inválido')
  const eocd = tailStart + eocdInTail
  const headerBytes = await blobBytes(file, eocd, Math.min(file.size, eocd + 22))
  const header = new DataView(headerBytes.buffer, headerBytes.byteOffset, headerBytes.byteLength)
  let count = header.getUint16(10, true)
  let cdSize = header.getUint32(12, true)
  let offset = header.getUint32(16, true)
  if (count === 0xffff || cdSize === 0xffffffff || offset === 0xffffffff) {
    if (eocd < 20) throw new Error('ZIP64 incompleto')
    const locatorBytes = await blobBytes(file, eocd - 20, eocd)
    const locator = new DataView(locatorBytes.buffer, locatorBytes.byteOffset, locatorBytes.byteLength)
    if (locator.getUint32(0, true) !== 0x07064b50) throw new Error('ZIP64 incompleto')
    const zip64Offset = Number(locator.getBigUint64(8, true))
    const zip64Bytes = await blobBytes(file, zip64Offset, zip64Offset + 56)
    const zip64 = new DataView(zip64Bytes.buffer, zip64Bytes.byteOffset, zip64Bytes.byteLength)
    if (zip64.getUint32(0, true) !== 0x06064b50) throw new Error('ZIP64 inválido')
    count = Number(zip64.getBigUint64(32, true))
    cdSize = Number(zip64.getBigUint64(40, true))
    offset = Number(zip64.getBigUint64(48, true))
  }
  const directory = await blobBytes(file, offset, offset + cdSize)
  const view = new DataView(directory.buffer, directory.byteOffset, directory.byteLength)
  const entries: ZipEntry[] = []
  let cursor = 0
  for (let i = 0; i < count && cursor + 46 <= directory.length; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break
    const compression = view.getUint16(cursor + 10, true)
    let compressedSize = view.getUint32(cursor + 20, true)
    let uncompressedSize = view.getUint32(cursor + 24, true)
    const nameLen = view.getUint16(cursor + 28, true)
    const extraLen = view.getUint16(cursor + 30, true)
    const commentLen = view.getUint16(cursor + 32, true)
    let localHeaderOffset = view.getUint32(cursor + 42, true)
    const name = new TextDecoder().decode(directory.subarray(cursor + 46, cursor + 46 + nameLen))
    const extra = directory.subarray(cursor + 46 + nameLen, cursor + 46 + nameLen + extraLen)
    const zip64 = readZip64Extra(extra, compressedSize, uncompressedSize, localHeaderOffset)
    compressedSize = zip64.compressedSize
    uncompressedSize = zip64.uncompressedSize
    localHeaderOffset = zip64.localHeaderOffset
    entries.push({ name, compression, compressedSize, uncompressedSize, localHeaderOffset })
    cursor += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

async function inflateRaw(data: Blob): Promise<Blob> {
  if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não descompacta ZIP')
  const stream = data.stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return await new Response(stream).blob()
}

export async function extractZipEntry(file: Blob, entryName: string): Promise<Blob> {
  const entries = await listZipEntriesFromBlob(file)
  const entry = entries.find((item) => item.name === entryName)
  if (!entry) throw new Error(`Arquivo interno não encontrado: ${entryName}`)
  const localBytes = await blobBytes(file, entry.localHeaderOffset, entry.localHeaderOffset + 30)
  const local = new DataView(localBytes.buffer, localBytes.byteOffset, localBytes.byteLength)
  if (local.getUint32(0, true) !== 0x04034b50) throw new Error('Cabeçalho local do ZIP inválido')
  const nameLen = local.getUint16(26, true)
  const extraLen = local.getUint16(28, true)
  const dataStart = entry.localHeaderOffset + 30 + nameLen + extraLen
  const packed = file.slice(dataStart, dataStart + entry.compressedSize)
  if (entry.compression === 0) return packed
  if (entry.compression === 8) return inflateRaw(packed)
  throw new Error('Compactação do ZIP não suportada')
}
