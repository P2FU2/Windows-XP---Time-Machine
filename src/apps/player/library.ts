import { ROOT_IDS, createId } from '../../shared/ids'
import { formatBytes, isAudioMime } from '../../shared/format'
import { sanitizeFileName } from '../../shared/sanitize'
import { getRepositories } from '../../data/repositories'
import { useVfs } from '../../os/vfs/store'
import { useWorld } from '../../world/store'
import { registerExistingAudio, titleFromFileName, wavDurationLabel } from '../music/audioFiles'
import type { TrackMeta } from '../../world/types'
import type { VfsNode } from '../../shared/types'
import { generateMusicWav, wavDurationSeconds } from './wav'

export const DEMO_SECONDS = 24

export const DEMO_TRACKS: { id: string; artist: string; title: string; album: string; genre: string }[] = [
  { id: 'wmp-demo-cais', artist: 'Conjunto Horizonte', title: 'Manhã no cais', album: 'Maré baixa', genre: 'MPB' },
  { id: 'wmp-demo-neon', artist: 'Estação Pixel', title: 'Luz de neon', album: 'Turno da noite', genre: 'Eletrônica' },
  { id: 'wmp-demo-mare', artist: 'Onda Livre', title: 'Maré alta', album: 'Costa azul', genre: 'Pop' },
  { id: 'wmp-demo-aula', artist: 'Rádio Campus', title: 'Intervalo', album: 'Pátio', genre: 'Rock' },
  { id: 'wmp-demo-chuva', artist: 'Antena Azul', title: 'Depois da chuva', album: 'Janela', genre: 'Folk' },
]

const ensuring = new Set<string>()

function musicFolderId(): string {
  const vfs = useVfs.getState()
  if (vfs.nodes[ROOT_IDS.music] && !vfs.nodes[ROOT_IDS.music].deleted) return ROOT_IDS.music
  return ROOT_IDS.downloads
}

function liveAudioNodes(): VfsNode[] {
  return Object.values(useVfs.getState().nodes).filter(
    (node) => node.kind === 'file' && !node.deleted && isAudioMime(node.mime, node.name),
  )
}

async function writeWavNode(name: string, bytes: Uint8Array, historicalDate: string): Promise<VfsNode | undefined> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const file = new File([copy], name, { type: 'audio/wav' })
  return useVfs.getState().importLocal(musicFolderId(), file, historicalDate)
}

async function readNodeBytes(node: VfsNode): Promise<Uint8Array | null> {
  if (!node.blobId) return null
  const record = await getRepositories().blobs.get(node.blobId)
  if (record?.blob) return new Uint8Array(await record.blob.arrayBuffer())
  if (record?.data?.includes(',')) {
    const binary = atob(record.data.split(',')[1] || '')
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    return bytes
  }
  return null
}

async function replaceNodeWav(node: VfsNode, bytes: Uint8Array): Promise<VfsNode> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blobId = node.blobId || createId('blob')
  await getRepositories().blobs.put({ id: blobId, blob: new Blob([copy], { type: 'audio/wav' }) })
  const next = { ...node, blobId, mime: 'audio/wav', size: bytes.byteLength }
  useVfs.setState({ nodes: { ...useVfs.getState().nodes, [node.id]: next } })
  return next
}

function isShortGeneratedWav(node: VfsNode, seconds: number, track: TrackMeta): boolean {
  if (!node.name.toLowerCase().endsWith('.wav')) return false
  if (node.size === 88244 || node.size === 352844) return true
  if (seconds >= 4) return false
  return track.album === 'BearShare'
}

function rememberDuration(track: TrackMeta, node: VfsNode, seconds: number): void {
  useWorld.getState().addTrack({
    ...track,
    fileId: node.id,
    format: node.name.toLowerCase().endsWith('.wav') ? 'WAV' : track.format,
    duration: wavDurationLabel(seconds || DEMO_SECONDS),
    size: formatBytes(node.size),
  })
}

export async function ensureTrackWav(track: TrackMeta, historicalDate: string): Promise<string | undefined> {
  const vfs = useVfs.getState()
  if (ensuring.has(track.id)) return track.fileId
  ensuring.add(track.id)
  try {
    const desired = `${sanitizeFileName(`${track.artist} - ${track.title}`)}.wav`
    const currentNode = track.fileId ? vfs.nodes[track.fileId] : undefined
    const existing =
      currentNode && !currentNode.deleted
        ? currentNode
        : vfs.children(musicFolderId()).find((node) => node.name.toLowerCase() === desired.toLowerCase())
    if (existing && !existing.deleted) {
      const bytes = await readNodeBytes(existing)
      const seconds = bytes ? wavDurationSeconds(bytes) : 0
      if (bytes && isShortGeneratedWav(existing, seconds, track)) {
        const nextBytes = generateMusicWav(track.id, DEMO_SECONDS)
        const node = await replaceNodeWav(existing, nextBytes)
        rememberDuration(track, node, wavDurationSeconds(nextBytes) || DEMO_SECONDS)
        return node.id
      }
      if (seconds > 0) rememberDuration(track, existing, seconds)
      else useWorld.getState().setTrackFile(track.id, existing.id)
      return existing.id
    }
    const bytes = generateMusicWav(track.id, DEMO_SECONDS)
    const node = await writeWavNode(desired, bytes, historicalDate)
    if (!node) return undefined
    rememberDuration(track, node, wavDurationSeconds(bytes) || DEMO_SECONDS)
    return node.id
  } finally {
    ensuring.delete(track.id)
  }
}

export async function ensurePlayerLibrary(historicalDate: string): Promise<void> {
  const world = useWorld.getState()
  if (!world.universe) return

  for (const node of liveAudioNodes()) {
    registerExistingAudio(node, historicalDate)
  }

  const latest = useWorld.getState().universe
  if (!latest) return

  if (latest.library.length === 0 && liveAudioNodes().length === 0) {
    for (const demo of DEMO_TRACKS) {
      const fileName = `${sanitizeFileName(`${demo.artist} - ${demo.title}`)}.wav`
      const existing = useVfs.getState().children(musicFolderId()).find((node) => node.name.toLowerCase() === fileName.toLowerCase())
      const bytes = generateMusicWav(demo.id, DEMO_SECONDS)
      const node = existing ?? (await writeWavNode(fileName, bytes, historicalDate))
      if (!node) continue
      const track: TrackMeta = {
        id: demo.id,
        title: demo.title,
        artist: demo.artist,
        album: demo.album,
        genre: demo.genre,
        year: Number(historicalDate.slice(0, 4)) || 2003,
        duration: wavDurationLabel(DEMO_SECONDS),
        format: 'WAV',
        size: formatBytes(node.size),
        publishedAt: historicalDate,
        fileId: node.id,
      }
      useWorld.getState().addTrack(track)
    }
  }

  const after = useWorld.getState().universe
  if (!after) return
  for (const id of after.library) {
    const track = after.tracks.find((item) => item.id === id)
    if (track) await ensureTrackWav(track, historicalDate)
  }

  await useVfs.getState().persist()
  await useWorld.getState().persist()
}

export function collectPlayerTracks(): TrackMeta[] {
  const universe = useWorld.getState().universe
  if (!universe) return []
  const fromLibrary = universe.library
    .map((id) => universe.tracks.find((track) => track.id === id))
    .filter((track): track is TrackMeta => Boolean(track))
  const knownFiles = new Set(fromLibrary.map((track) => track.fileId).filter(Boolean))
  const extras: TrackMeta[] = []
  for (const node of liveAudioNodes()) {
    if (knownFiles.has(node.id)) continue
    const names = titleFromFileName(node.name)
    extras.push({
      id: `file-${node.id}`,
      title: names.title,
      artist: names.artist,
      album: 'Músicas',
      genre: 'Local',
      year: 2003,
      duration: '0:00',
      format: node.name.toLowerCase().endsWith('.wav') ? 'WAV' : 'MP3',
      size: formatBytes(node.size),
      publishedAt: node.historicalDate,
      fileId: node.id,
    })
  }
  return [...fromLibrary, ...extras]
}

export function trackFromFileId(fileId: string, historicalDate: string): TrackMeta | undefined {
  const node = useVfs.getState().nodes[fileId]
  if (!node || node.deleted) return undefined
  return registerExistingAudio(node, historicalDate) ?? collectPlayerTracks().find((track) => track.fileId === fileId)
}

