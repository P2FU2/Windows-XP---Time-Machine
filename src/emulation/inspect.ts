import type { EmulationEngineId } from './types'
import { listZipEntriesFromBlob } from './zip'

export interface GameFormatMatch {
  engine: EmulationEngineId
  system: string
  platform: string
  core?: string
  format: string
  limitations: string
  playable: boolean
  innerFile?: string
}

const EXT_MATCH: { ext: string; match: GameFormatMatch }[] = [
  { ext: '.jsdos', match: { engine: 'jsdos', system: 'dos', platform: 'MS-DOS', format: 'jsdos', limitations: 'Pacote JS-DOS. Precisa de mount C: no dosbox.conf.', playable: true } },
  { ext: '.exe', match: { engine: 'jsdos', system: 'dos', platform: 'MS-DOS', format: 'exe', limitations: 'Executável DOS. Programas Windows modernos não rodam no JS-DOS.', playable: true } },
  { ext: '.com', match: { engine: 'jsdos', system: 'dos', platform: 'MS-DOS', format: 'com', limitations: 'Programa COM de MS-DOS.', playable: true } },
  { ext: '.nes', match: { engine: 'emulatorjs', system: 'nes', platform: 'NES', core: 'nes', format: 'nes', limitations: 'ROM NES no núcleo FCEUmm hospedado neste projeto.', playable: true } },
  { ext: '.sfc', match: { engine: 'emulatorjs', system: 'snes', platform: 'SNES', core: 'snes', format: 'sfc', limitations: 'ROM SNES no núcleo Snes9x hospedado neste projeto.', playable: true } },
  { ext: '.smc', match: { engine: 'emulatorjs', system: 'snes', platform: 'SNES', core: 'snes', format: 'smc', limitations: 'ROM SNES no núcleo Snes9x hospedado neste projeto.', playable: true } },
  { ext: '.gba', match: { engine: 'emulatorjs', system: 'gba', platform: 'Game Boy Advance', core: 'gba', format: 'gba', limitations: 'ROM GBA no núcleo mGBA hospedado neste projeto.', playable: true } },
  { ext: '.gb', match: { engine: 'emulatorjs', system: 'gb', platform: 'Game Boy', core: 'gb', format: 'gb', limitations: 'O núcleo Game Boy não está hospedado nesta instalação. Hospede o core gambatte no EmulatorJS para executar.', playable: false } },
  { ext: '.gbc', match: { engine: 'emulatorjs', system: 'gb', platform: 'Game Boy Color', core: 'gb', format: 'gbc', limitations: 'O núcleo Game Boy Color não está hospedado nesta instalação. Hospede o core gambatte no EmulatorJS para executar.', playable: false } },
  { ext: '.md', match: { engine: 'emulatorjs', system: 'segaMD', platform: 'Mega Drive', core: 'segaMD', format: 'md', limitations: 'O núcleo Mega Drive não está hospedado nesta instalação.', playable: false } },
  { ext: '.gen', match: { engine: 'emulatorjs', system: 'segaMD', platform: 'Mega Drive', core: 'segaMD', format: 'gen', limitations: 'O núcleo Mega Drive não está hospedado nesta instalação.', playable: false } },
  { ext: '.smd', match: { engine: 'emulatorjs', system: 'segaMD', platform: 'Mega Drive', core: 'segaMD', format: 'smd', limitations: 'O núcleo Mega Drive não está hospedado nesta instalação.', playable: false } },
  { ext: '.swf', match: { engine: 'ruffle', system: 'flash', platform: 'Flash', format: 'swf', limitations: 'SWF no Ruffle. ActionScript 3 avançado pode falhar.', playable: true } },
  { ext: '.img', match: { engine: 'v86', system: 'pc', platform: 'PC', format: 'img', limitations: 'Imagem de disquete ou disco para v86.', playable: true } },
  { ext: '.ima', match: { engine: 'v86', system: 'pc', platform: 'PC', format: 'ima', limitations: 'Imagem de disquete para v86.', playable: true } },
  { ext: '.iso', match: { engine: 'v86', system: 'pc', platform: 'PC', format: 'iso', limitations: 'ISO de PC montado no v86. CD instalador Windows precisa de um disco Windows anexado na biblioteca.', playable: true } },
  { ext: '.mdx', match: { engine: 'v86', system: 'pc', platform: 'PC', format: 'mdx', limitations: 'Imagem MDX convertida para ISO na instalação e montada no v86.', playable: true } },
  { ext: '.mds', match: { engine: 'v86', system: 'pc', platform: 'PC', format: 'mds', limitations: 'Descritor MDS. Envie o MDX ou o ISO correspondente para montar no v86.', playable: false } },
  { ext: '.html', match: { engine: 'wasm', system: 'browser', platform: 'Navegador', format: 'html', limitations: 'Página local WebAssembly/WebGL.', playable: true } },
  { ext: '.htm', match: { engine: 'iframe', system: 'web', platform: 'Web', format: 'htm', limitations: 'Página local em iframe.', playable: true } },
  { ext: '.mpq', match: { engine: 'diabloweb', system: 'diablo', platform: 'PC', format: 'mpq', limitations: 'Arquivo MPQ da sua cópia. DiabloWeb só executa com o motor hospedado e os dados próprios.', playable: true } },
  { ext: '.phd', match: { engine: 'openlara', system: 'tomb', platform: 'PC', format: 'phd', limitations: 'Nível Tomb Raider da sua cópia. OpenLara precisa do motor hospedado.', playable: true } },
]

export function matchFileName(name: string): GameFormatMatch | null {
  const lower = name.toLowerCase()
  return EXT_MATCH.find((item) => lower.endsWith(item.ext))?.match ?? null
}

function findSignature(bytes: Uint8Array, signature: number, fromEnd = true): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (fromEnd) {
    for (let i = bytes.length - 4; i >= 0; i--) {
      if (view.getUint32(i, true) === signature) return i
    }
    return -1
  }
  for (let i = 0; i <= bytes.length - 4; i++) {
    if (view.getUint32(i, true) === signature) return i
  }
  return -1
}

export function listZipNames(buffer: ArrayBuffer): string[] {
  const bytes = new Uint8Array(buffer)
  const eocd = findSignature(bytes, 0x06054b50)
  if (eocd < 0) throw new Error('ZIP inválido')
  const view = new DataView(buffer)
  let count = view.getUint16(eocd + 10, true)
  let cdSize = view.getUint32(eocd + 12, true)
  let offset = view.getUint32(eocd + 16, true)
  if (count === 0xffff || cdSize === 0xffffffff || offset === 0xffffffff) {
    const locator = eocd >= 20 ? eocd - 20 : -1
    if (locator < 0 || view.getUint32(locator, true) !== 0x07064b50) throw new Error('ZIP64 incompleto')
    const zip64 = Number(view.getBigUint64(locator + 8, true))
    if (zip64 < 0 || zip64 + 56 > bytes.length || view.getUint32(zip64, true) !== 0x06064b50) {
      throw new Error('ZIP64 inválido')
    }
    count = Number(view.getBigUint64(zip64 + 32, true))
    cdSize = Number(view.getBigUint64(zip64 + 40, true))
    offset = Number(view.getBigUint64(zip64 + 48, true))
  }
  return readCentralDirectory(bytes, offset, count, cdSize)
}

function readCentralDirectory(bytes: Uint8Array, offset: number, count: number, cdSize: number): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const names: string[] = []
  const end = Math.min(bytes.length, offset + cdSize)
  let cursor = offset
  for (let i = 0; i < count && cursor + 46 <= end; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break
    const nameLen = view.getUint16(cursor + 28, true)
    const extraLen = view.getUint16(cursor + 30, true)
    const commentLen = view.getUint16(cursor + 32, true)
    names.push(new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen)))
    cursor += 46 + nameLen + extraLen + commentLen
  }
  return names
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

export async function listZipNamesFromBlob(file: Blob): Promise<string[]> {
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
  return readCentralDirectory(directory, 0, count, cdSize)
}

export function matchZipNames(names: string[]): GameFormatMatch | null {
  const files = names.filter((name) => !name.endsWith('/'))
  if (files.some((name) => /\.jsdos\/|dosbox\.conf$/i.test(name) || name.toLowerCase().endsWith('.jsdos'))) {
    return { engine: 'jsdos', system: 'dos', platform: 'MS-DOS', format: 'zip-jsdos', limitations: 'ZIP com pacote DOS/JS-DOS.', playable: true }
  }
  if (files.some((name) => /(^|\/)(diabdat|spawn)\.mpq$/i.test(name))) {
    return { engine: 'diabloweb', system: 'diablo', platform: 'PC', format: 'zip-mpq', limitations: 'ZIP com MPQ da sua cópia de Diablo.', playable: true }
  }
  if (files.some((name) => /(^|\/)(valve|cstrike)\//i.test(name) || /(^|\/)valve\.pak$/i.test(name))) {
    return { engine: 'webxash', system: 'goldsrc', platform: 'PC', format: 'zip-goldsrc', limitations: 'ZIP com arquivos GoldSrc da sua instalação.', playable: true }
  }
  if (files.some((name) => /(^|\/)war3.*\.(mpq|w3mod)$/i.test(name) || /(^|\/)gamedata\//i.test(name))) {
    return { engine: 'wc3-wasm', system: 'wc3', platform: 'PC', format: 'zip-wc3', limitations: 'ZIP com dados de Warcraft III da sua instalação.', playable: true }
  }
  for (const name of files) {
    const match = matchFileName(name)
    if (match) {
      return {
        ...match,
        format: `zip-${match.format}`,
        innerFile: name,
        limitations: `${match.limitations} Arquivo interno: ${name}.`,
      }
    }
  }
  const dosFile = files.find((name) => /\.(exe|com|bat)$/i.test(name))
  if (dosFile) {
    return {
      engine: 'jsdos',
      system: 'dos',
      platform: 'MS-DOS',
      format: 'zip-dos',
      innerFile: dosFile,
      limitations: 'ZIP com executável DOS. Jogos Windows de CD não rodam neste motor.',
      playable: true,
    }
  }
  return null
}

export async function inspectGameFile(file: File): Promise<GameFormatMatch> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.zip')) {
    const names = (await listZipEntriesFromBlob(file)).map((entry) => entry.name)
    const match = matchZipNames(names)
    if (!match) throw new Error('O ZIP não contém ROM, SWF, ISO, IMG nem pacote DOS reconhecido')
    return match
  }
  const match = matchFileName(file.name)
  if (!match) throw new Error('Formato não reconhecido')
  return match
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
