import { ROOT_IDS, createId } from '../../shared/ids'
import { formatBytes, isAudioMime, mimeFromName } from '../../shared/format'
import { sanitizeFileName } from '../../shared/sanitize'
import { emptyNode } from '../../os/vfs/ops'
import { useVfs } from '../../os/vfs/store'
import { useWorld } from '../../world/store'
import type { VfsNode } from '../../shared/types'
import type { TrackMeta } from '../../world/types'
import { applyAudioTags, durationLabel, probeAudioDuration, readAudioTags } from './audioMeta'

export const MAX_AUDIO_BYTES = 12 * 1024 * 1024

export function isBearShareAudio(name: string, mime = ''): boolean {
  const lower = name.toLowerCase()
  return (
    lower.endsWith('.mp3') ||
    lower.endsWith('.wav') ||
    lower.endsWith('.ogg') ||
    mime === 'audio/mpeg' ||
    mime === 'audio/wav' ||
    mime === 'audio/x-wav' ||
    mime === 'audio/wave' ||
    mime === 'audio/ogg'
  )
}

export function audioFormat(name: string, mime = ''): 'MP3' | 'WAV' | 'OGG' {
  const lower = name.toLowerCase()
  if (lower.endsWith('.wav') || mime.includes('wav')) return 'WAV'
  if (lower.endsWith('.ogg') || mime.includes('ogg')) return 'OGG'
  return 'MP3'
}

export function titleFromFileName(name: string): { artist: string; title: string } {
  const stem = name.replace(/\.(mp3|wav|ogg)$/i, '')
  const split = stem.split(' - ')
  if (split.length >= 2) return { artist: split[0].trim() || 'Artista local', title: split.slice(1).join(' - ').trim() || stem }
  return { artist: 'Arquivo local', title: stem || 'Faixa' }
}

export function ensureMusicFolder(historicalDate: string): string {
  const vfs = useVfs.getState()
  const existing = vfs.nodes[ROOT_IDS.music]
  if (existing && !existing.deleted && existing.kind === 'folder') return ROOT_IDS.music
  const folder = emptyNode({
    id: ROOT_IDS.music,
    parentId: vfs.nodes[ROOT_IDS.documents] && !vfs.nodes[ROOT_IDS.documents].deleted ? ROOT_IDS.documents : ROOT_IDS.disk,
    name: 'Minhas músicas',
    kind: 'folder',
    historicalDate,
    system: true,
  })
  useVfs.setState({ nodes: { ...vfs.nodes, [folder.id]: folder } })
  return folder.id
}

export function ensureBearShareFolder(historicalDate: string): string {
  const vfs = useVfs.getState()
  const existing = vfs.nodes[ROOT_IDS.bearshare]
  if (existing && !existing.deleted && existing.kind === 'folder') return ROOT_IDS.bearshare
  const parentId = ensureMusicFolder(historicalDate)
  const folder = emptyNode({
    id: ROOT_IDS.bearshare,
    parentId,
    name: 'BearShare',
    kind: 'folder',
    historicalDate,
    system: true,
  })
  useVfs.setState({ nodes: { ...vfs.nodes, [folder.id]: folder } })
  return folder.id
}

function nodeUnderFolder(node: VfsNode, folderId: string): boolean {
  const nodes = useVfs.getState().nodes
  let current: VfsNode | undefined = node
  while (current) {
    if (current.id === folderId) return true
    current = current.parentId ? nodes[current.parentId] : undefined
  }
  return false
}

export function collectMusicFolderAudio(): VfsNode[] {
  const vfs = useVfs.getState()
  const roots = [ROOT_IDS.music, ROOT_IDS.bearshare].filter((id) => vfs.nodes[id] && !vfs.nodes[id].deleted)
  const found: VfsNode[] = []
  const seen = new Set<string>()
  const walk = (folderId: string) => {
    for (const child of vfs.children(folderId)) {
      if (child.kind === 'folder') walk(child.id)
      else if (isBearShareAudio(child.name, child.mime) && !seen.has(child.id)) {
        seen.add(child.id)
        found.push(child)
      }
    }
  }
  for (const root of roots) walk(root)
  return found
}

async function readNodeBytes(node: VfsNode): Promise<Uint8Array | null> {
  if (!node.blobId) return null
  const blob = await useVfs.getState().readBlob(node.blobId)
  if (!blob) return null
  return new Uint8Array(await blob.arrayBuffer())
}

async function placeInMusicFolder(node: VfsNode, historicalDate: string): Promise<VfsNode> {
  const musicId = ensureMusicFolder(historicalDate)
  if (nodeUnderFolder(node, musicId)) return node
  if (!node.blobId) return node
  const blob = await useVfs.getState().readBlob(node.blobId)
  if (!blob) return node
  const file = new File([blob], node.name, { type: node.mime || 'audio/mpeg' })
  const copied = await useVfs.getState().importLocal(musicId, file, historicalDate)
  return copied ?? node
}

function baseTrackFromNode(node: VfsNode, historicalDate: string, existing?: TrackMeta): TrackMeta {
  const names = titleFromFileName(node.name)
  return {
    id: existing?.id ?? createId('trk'),
    title: existing?.title || names.title,
    artist: existing?.artist || names.artist,
    album: existing?.album || 'BearShare',
    genre: existing?.genre || 'Local',
    year: existing?.year || Number(historicalDate.slice(0, 4)) || 2009,
    duration: existing?.duration || '0:00',
    format: audioFormat(node.name, node.mime),
    size: formatBytes(node.size),
    publishedAt: existing?.publishedAt || historicalDate,
    fileId: node.id,
    trackNumber: existing?.trackNumber,
  }
}

export async function enrichTrackFromNode(track: TrackMeta, node: VfsNode): Promise<TrackMeta> {
  const bytes = await readNodeBytes(node)
  const names = titleFromFileName(node.name)
  let next = track
  if (bytes) {
    const tags = readAudioTags(bytes, node.name)
    next = applyAudioTags(next, tags, names)
    if ((!next.duration || next.duration === '0:00') && node.blobId) {
      const blob = await useVfs.getState().readBlob(node.blobId)
      if (blob) {
        const seconds = tags.durationSeconds || (await probeAudioDuration(blob))
        if (seconds > 0) next = { ...next, duration: durationLabel(seconds) }
      }
    }
  }
  useWorld.getState().addTrack(next)
  return next
}

export function generateToneWav(seed: string, seconds = 8): Uint8Array {
  const sampleRate = 22050
  const samples = sampleRate * seconds
  const dataSize = samples * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, dataSize, true)
  let hash = 0
  for (const char of seed) hash = (hash * 33 + char.charCodeAt(0)) >>> 0
  const scale = [0, 2, 4, 5, 7, 9, 11]
  const root = 196 + (hash % 80)
  const beat = Math.max(1, Math.floor(sampleRate * 0.28))
  for (let i = 0; i < samples; i += 1) {
    const step = Math.floor(i / beat)
    const note = scale[(hash + step * 3) % scale.length]
    const freq = root * 2 ** (note / 12)
    const bass = root / 2
    const phase = i / sampleRate
    const envelope = Math.min(1, (i % beat) / 400) * Math.min(1, (beat - (i % beat)) / 900)
    const lead = Math.sin(2 * Math.PI * freq * phase) * 0.18
    const low = Math.sin(2 * Math.PI * bass * phase) * 0.08
    const sample = (lead + low) * envelope * 32767
    view.setInt16(44 + i * 2, sample, true)
  }
  return new Uint8Array(buffer)
}

export function wavDurationLabel(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function registerExistingAudio(node: VfsNode, historicalDate: string): TrackMeta | undefined {
  if (node.kind !== 'file' || node.deleted || !isBearShareAudio(node.name, node.mime)) return undefined
  const universe = useWorld.getState().universe
  const existing = universe?.tracks.find((track) => track.fileId === node.id)
  if (existing) {
    if (!universe?.library.includes(existing.id)) useWorld.getState().addTrack(existing)
    return existing
  }
  const track = baseTrackFromNode(node, historicalDate)
  useWorld.getState().addTrack(track)
  return track
}

export async function addAudioNodeToLibrary(node: VfsNode, historicalDate: string): Promise<TrackMeta | undefined> {
  if (node.kind !== 'file' || node.deleted || !isBearShareAudio(node.name, node.mime)) return undefined
  const placed = await placeInMusicFolder(node, historicalDate)
  const registered = registerExistingAudio(placed, historicalDate)
  if (!registered) return undefined
  return enrichTrackFromNode(registered, placed)
}

export async function scanMusicLibrary(historicalDate: string): Promise<void> {
  ensureMusicFolder(historicalDate)
  ensureBearShareFolder(historicalDate)
  for (const node of collectMusicFolderAudio()) {
    const registered = registerExistingAudio(node, historicalDate)
    if (registered) await enrichTrackFromNode(registered, node)
  }
}

export async function saveAudioFile(file: File, historicalDate: string): Promise<TrackMeta | undefined> {
  if (!isBearShareAudio(file.name, file.type) || file.size > MAX_AUDIO_BYTES) return undefined
  const folderId = ensureMusicFolder(historicalDate)
  const node = await useVfs.getState().importLocal(folderId, file, historicalDate)
  if (!node) return undefined
  const saved = useVfs.getState().nodes[node.id] ?? node
  const track = registerExistingAudio(saved, historicalDate)
  if (!track) return undefined
  return enrichTrackFromNode(track, saved)
}

const savingTracks = new Set<string>()

export async function saveGeneratedWav(track: TrackMeta, historicalDate: string): Promise<string | undefined> {
  if (savingTracks.has(track.id)) return undefined
  savingTracks.add(track.id)
  try {
    const latest = useWorld.getState().universe?.tracks.find((item) => item.id === track.id) ?? track
    if (latest.fileId && useVfs.getState().nodes[latest.fileId] && !useVfs.getState().nodes[latest.fileId].deleted) return latest.fileId
    const folderId = ensureBearShareFolder(historicalDate)
    const desired = `${sanitizeFileName(`${latest.artist} - ${latest.title}`)}.wav`
    const existing = useVfs.getState().children(folderId).find((node) => node.name.toLowerCase() === desired.toLowerCase())
    if (existing) {
      useWorld.getState().setTrackFile(latest.id, existing.id)
      return existing.id
    }
    const seconds = 8
    const bytes = generateToneWav(latest.id, seconds)
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const file = new File([copy], desired, { type: 'audio/wav' })
    const node = await useVfs.getState().importLocal(folderId, file, historicalDate)
    if (!node) return undefined
    useWorld.getState().setTrackFile(latest.id, node.id)
    const universe = useWorld.getState().universe
    const current = universe?.tracks.find((item) => item.id === latest.id)
    if (current) {
      useWorld.getState().addTrack({
        ...current,
        fileId: node.id,
        format: 'WAV',
        duration: wavDurationLabel(seconds),
        size: formatBytes(node.size),
      })
    }
    return node.id
  } finally {
    savingTracks.delete(track.id)
  }
}

export async function downloadAudioUrl(raw: string, historicalDate: string): Promise<TrackMeta | undefined> {
  const url = raw.trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('Informe um endereço http ou https de um arquivo de áudio.')
  const response = await fetch(`/itm-audio?url=${encodeURIComponent(url)}`)
  if (!response.ok) {
    const detail = (await response.text()).trim()
    throw new Error(detail || 'Não foi possível baixar um MP3, WAV ou OGG desse endereço.')
  }
  const blob = await response.blob()
  if (blob.size > MAX_AUDIO_BYTES) throw new Error('O arquivo passa do limite de 12 MB.')
  const headerName = response.headers.get('x-itm-filename') || ''
  const fromUrl = decodeURIComponent(url.split('?')[0]?.split('/').pop() || '')
  const name = sanitizeFileName(headerName || fromUrl) || 'download.mp3'
  const mime = blob.type || mimeFromName(name)
  if (!isBearShareAudio(name, mime) && !isAudioMime(mime, name)) {
    throw new Error('O endereço precisa apontar para um arquivo MP3, WAV ou OGG.')
  }
  const file = new File([blob], isBearShareAudio(name, mime) ? name : `${name}.mp3`, { type: mime || 'audio/mpeg' })
  const track = await saveAudioFile(file, historicalDate)
  if (!track) throw new Error('O arquivo baixado não pôde ser salvo em Minhas músicas.')
  return track
}
