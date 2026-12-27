import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sounds } from '../../shared/audio'
import { HistoricalEngine } from '../../os/historical/engine'
import { useClock } from '../../os/clock/store'
import { useVfs } from '../../os/vfs/store'
import { useWorld } from '../../world/store'
import type { TrackMeta } from '../../world/types'
import { launchApp } from '../launch'
import { MenuBar } from '../../os/menus/MenuBar'
import type { AppLaunchContext } from '../types'
import { useWindows } from '../../os/window-manager/store'
import { addAudioNodeToLibrary, collectMusicFolderAudio, downloadAudioUrl, ensureBearShareFolder, ensureMusicFolder, saveAudioFile, saveGeneratedWav, scanMusicLibrary } from './audioFiles'
import { bearshareEra, bearshareVersion } from './version'
import { formatBytes as formatFileSize } from '../../shared/format'
import { BearShareV8, type BearPane, type ShareHit } from './BearShareV8'
import { parseTrackSeconds, trackMatchesQuery } from './bearshareUi'
import { durationLabel as formatTrackDuration } from './audioMeta'

type Pane = BearPane
type MediaType = 'all' | 'audio' | 'video' | 'images' | 'docs'

const STATUS_LABEL: Record<string, string> = {
  queued: 'Queued',
  downloading: 'Downloading',
  paused: 'Paused',
  cancelled: 'Cancelled',
  done: 'Complete',
}

const VIDEO_EXTS = ['mpg', 'avi', 'mpeg', 'wmv']
const VIDEO_KINDS = ['Clipe da lan house', 'Show no colegio', 'Ensaio da banda', 'Video de ferias', 'Curta da turma', 'Making of']

function formatShareSize(value: number): string {
  return formatFileSize(value)
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function rankOf(seed: number): number {
  return 18 + (seed % 82)
}

function sourcesOf(seed: number): number {
  return 4 + (seed % 320)
}

function sizeOfTrack(index: number): number {
  const mb = 3 + (index % 5) + (index % 9) / 10
  return Math.round(mb * 1024 * 1024)
}

export function BearShareLogo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="3" y="6" width="26" height="20" rx="3" fill="#2f6fbf" />
      <circle cx="10" cy="16" r="3.2" fill="#f4d35e" />
      <circle cx="22" cy="11" r="3.2" fill="#7ad0ff" />
      <circle cx="22" cy="21" r="3.2" fill="#7ad0ff" />
      <path d="M13 16h6M19.2 12.4 13.4 15.2M19.2 19.6 13.4 16.8" stroke="#fff" strokeWidth="1.5" />
    </svg>
  )
}

function ToolIcon({ children }: { children: ReactNode }) {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      {children}
    </svg>
  )
}

export function MusicApp({ setTitle, windowId, payload }: AppLaunchContext) {
  const universe = useWorld((s) => s.universe)
  const queueDownload = useWorld((s) => s.queueDownload)
  const pauseDownload = useWorld((s) => s.pauseDownload)
  const resumeDownload = useWorld((s) => s.resumeDownload)
  const cancelDownload = useWorld((s) => s.cancelDownload)
  const tickDownloads = useWorld((s) => s.tickDownloads)
  const date = useClock((s) => s.currentDateString())
  const nodes = useVfs((s) => s.nodes)
  const blobUrl = useVfs((s) => s.blobUrl)
  const [pane, setPane] = useState<Pane>(() => (bearshareEra(useClock.getState().currentDateString()) === 'v8' ? 'library' : 'search'))
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [mediaType, setMediaType] = useState<MediaType>('all')
  const [history, setHistory] = useState<string[]>([])
  const [playing, setPlaying] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [pausedResults, setPausedResults] = useState(false)
  const [frozenHits, setFrozenHits] = useState<ShareHit[]>([])
  const [advanced, setAdvanced] = useState(false)
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [urlDraft, setUrlDraft] = useState('')
  const [fileError, setFileError] = useState('')
  const [extFilter, setExtFilter] = useState('all')
  const [hostNote, setHostNote] = useState('')
  const [volume, setVolume] = useState(70)
  const [clock, setClock] = useState('00:00')
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(true)
  const [libraryQuery, setLibraryQuery] = useState('')
  const [urlBusy, setUrlBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const loadedBlob = useRef<string | null>(null)
  const objectUrl = useRef<string | null>(null)
  const version = bearshareVersion(date)
  const era = bearshareEra(date)
  const libraryReady = Boolean(universe)
  const musicStamp = collectMusicFolderAudio()
    .map((node) => `${node.id}:${node.size}:${node.modifiedAt}`)
    .join('|')

  useEffect(() => {
    setTitle(era === 'v8' ? 'BearShare' : version)
  }, [era, setTitle, version])

  useEffect(() => {
    if (!libraryReady) return
    ensureMusicFolder(date)
    ensureBearShareFolder(date)
    void scanMusicLibrary(date)
  }, [date, libraryReady, musicStamp])

  useEffect(() => {
    const timer = window.setInterval(() => tickDownloads(), 700)
    return () => window.clearInterval(timer)
  }, [tickDownloads])

  useEffect(() => {
    if (!universe) return
    for (const job of universe.downloads) {
      if (job.status !== 'done') continue
      const track = universe.tracks.find((item) => item.id === job.trackId)
      if (track && !track.fileId) void saveGeneratedWav(track, date)
    }
  }, [date, universe])

  useEffect(() => {
    const fileId = payload.fileId
    if (!fileId || !universe) return
    const node = nodes[fileId]
    if (!node) return
    void addAudioNodeToLibrary(node, date).then((track) => {
      if (!track) return
      setPlaying(track.id)
      setPane(era === 'v8' ? 'library' : 'theater')
    })
  }, [date, era, nodes, payload.fileId, universe])

  const tracks = useMemo(() => {
    if (!universe) return []
    return HistoricalEngine.filterByDate(universe.tracks, date)
  }, [date, universe])

  const liveHits = useMemo(() => {
    if (!query.trim()) return []
    const needle = query.trim().toLowerCase()
    const audioHits: ShareHit[] =
      mediaType === 'video' || mediaType === 'images' || mediaType === 'docs'
        ? []
        : tracks
            .filter((item) => trackMatchesQuery(item, needle) || item.genre.toLowerCase().includes(needle))
            .slice(0, 48)
            .map((track, index) => ({
              id: track.id,
              fileName: `${track.artist} - ${track.title}.${track.format.toLowerCase()}`,
              sizeBytes: sizeOfTrack(index),
              type: 'Audio' as const,
              sources: sourcesOf(track.title.length + track.year + index),
              rank: rankOf(track.title.length * 3 + index),
              trackId: track.id,
            }))
    const videoHits: ShareHit[] =
      mediaType === 'audio' || mediaType === 'images' || mediaType === 'docs'
        ? []
        : VIDEO_KINDS.map((kind, index) => {
            const ext = VIDEO_EXTS[index % VIDEO_EXTS.length]
            return {
              id: `vid_${index}_${needle}`,
              fileName: `${kind} - ${query.trim()} - parte ${index + 1}.${ext}`,
              sizeBytes: 12_000_000 + index * 8_450_321 + needle.length * 10007,
              type: 'Video' as const,
              sources: sourcesOf(index * 17 + needle.length),
              rank: rankOf(40 + index * 9),
            }
          })
    const visibleVideos = mediaType === 'video' || mediaType === 'all' ? videoHits : []
    const merged = [...visibleVideos, ...audioHits].sort((a, b) => b.sources - a.sources).slice(0, 60)
    if (extFilter === 'all') return merged
    return merged.filter((item) => item.fileName.toLowerCase().endsWith(extFilter))
  }, [extFilter, mediaType, query, tracks])
  const hits = pausedResults ? frozenHits : liveHits

  const playingFileId = universe?.tracks.find((item) => item.id === playing)?.fileId
  const playingBlobId = playingFileId ? nodes[playingFileId]?.blobId ?? null : null

  useEffect(() => {
    if (!playingBlobId) {
      if (objectUrl.current) {
        URL.revokeObjectURL(objectUrl.current)
        objectUrl.current = null
      }
      loadedBlob.current = null
      setAudioSrc(null)
      return
    }
    if (loadedBlob.current === playingBlobId) return
    let alive = true
    void blobUrl(playingBlobId).then((url) => {
      if (!alive || !url) return
      if (objectUrl.current && objectUrl.current !== url) URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = url.startsWith('blob:') ? url : null
      loadedBlob.current = playingBlobId
      setAudioSrc(url)
    })
    return () => {
      alive = false
    }
  }, [blobUrl, playingBlobId])

  useEffect(() => {
    return () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = volume / 100
  }, [volume, audioSrc, universe])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const sync = () => {
      setClock(formatClock(audio.currentTime))
      setElapsed(audio.currentTime)
      setPaused(audio.paused)
    }
    const rememberDuration = () => {
      sync()
      if (!playing || !Number.isFinite(audio.duration) || audio.duration <= 0) return
      const track = useWorld.getState().universe?.tracks.find((item) => item.id === playing)
      if (!track || (track.duration && track.duration !== '0:00')) return
      useWorld.getState().addTrack({ ...track, duration: formatTrackDuration(audio.duration) })
    }
    audio.addEventListener('timeupdate', sync)
    audio.addEventListener('ended', sync)
    audio.addEventListener('play', sync)
    audio.addEventListener('pause', sync)
    audio.addEventListener('loadedmetadata', rememberDuration)
    sync()
    if (audio.readyState >= 1) rememberDuration()
    if (audioSrc) void audio.play().catch(() => setPaused(true))
    return () => {
      audio.removeEventListener('timeupdate', sync)
      audio.removeEventListener('ended', sync)
      audio.removeEventListener('play', sync)
      audio.removeEventListener('pause', sync)
      audio.removeEventListener('loadedmetadata', rememberDuration)
    }
  }, [audioSrc, playing])

  if (!universe) return <div className="bearshare">Connecting...</div>

  const selectedHit = hits.find((item) => item.id === selected) ?? null
  const playingTrack = universe.tracks.find((item) => item.id === playing) ?? null
  const hosts = 180000 + (date.charCodeAt(8) % 40) * 1200
  const libraryTracks = universe.library
    .map((id) => universe.tracks.find((item) => item.id === id))
    .filter((item): item is TrackMeta => Boolean(item))
  const activeDownloads = universe.downloads.filter((job) => job.status === 'downloading').length

  const runSearch = (value = draft) => {
    const next = value.trim()
    setDraft(next)
    setQuery(next)
    setPausedResults(false)
    setPane('search')
    if (next) setHistory((prev) => [next, ...prev.filter((item) => item !== next)].slice(0, 10))
    sounds.click()
  }

  const downloadHit = (hit: ShareHit) => {
    if (!hit.trackId) {
      setFileError('Só arquivos de áudio da rede simulada são transferidos. Vídeo, imagem e documento ficam na pesquisa.')
      setPane('downloads')
      return
    }
    setFileError('')
    queueDownload(hit.trackId)
    setPane('downloads')
    sounds.asterisk()
  }

  const stepTrack = (direction: number) => {
    const ids = libraryTracks.length ? libraryTracks.map((item) => item.id) : tracks.map((item) => item.id)
    if (!ids.length) return
    const current = playing ? ids.indexOf(playing) : -1
    const next = ids[(current + direction + ids.length) % ids.length]
    if (next) playTrack(next)
  }

  const playTrack = (id: string) => {
    setPlaying(id)
    if (era !== 'v8') setPane('theater')
    sounds.asterisk()
  }

  const addLocalFiles = async (files: FileList | File[] | null) => {
    if (!files?.length) return
    setFileError('')
    let added = 0
    for (const file of Array.from(files)) {
      const track = await saveAudioFile(file, date)
      if (track) added += 1
    }
    if (!added) setFileError('Escolha um arquivo MP3, WAV ou OGG de até 12 MB.')
    else {
      setPane(era === 'v8' ? 'library' : 'library')
      sounds.asterisk()
    }
  }

  const downloadFromUrl = async () => {
    setFileError('')
    setUrlBusy(true)
    try {
      const track = await downloadAudioUrl(urlDraft, date)
      if (!track) {
        setFileError('Não foi possível baixar um MP3, WAV ou OGG desse endereço.')
        return
      }
      setUrlDraft('')
      setPlaying(track.id)
      setPane(era === 'v8' ? 'library' : 'theater')
      sounds.asterisk()
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Não foi possível baixar esse endereço.')
    } finally {
      setUrlBusy(false)
    }
  }

  const tools: Array<{ id: Pane; label: string; icon: ReactNode }> = [
    {
      id: 'search',
      label: 'Search',
      icon: (
        <ToolIcon>
          <circle cx="14" cy="14" r="8" fill="#dfefff" stroke="#2b6cb0" strokeWidth="2" />
          <path d="M20 20l7 7" stroke="#2b6cb0" strokeWidth="3" />
        </ToolIcon>
      ),
    },
    {
      id: 'downloads',
      label: 'Downloads',
      icon: (
        <ToolIcon>
          <path d="M6 22h20v4H6z" fill="#c9a227" />
          <path d="M16 4v14M10 13l6 6 6-6" fill="none" stroke="#2f9e44" strokeWidth="2.4" />
        </ToolIcon>
      ),
    },
    {
      id: 'uploads',
      label: 'Uploads',
      icon: (
        <ToolIcon>
          <path d="M6 22h20v4H6z" fill="#c9a227" />
          <path d="M16 20V6M10 12l6-6 6 6" fill="none" stroke="#2f9e44" strokeWidth="2.4" />
        </ToolIcon>
      ),
    },
    {
      id: 'library',
      label: 'Library',
      icon: (
        <ToolIcon>
          <rect x="6" y="5" width="16" height="22" rx="1" fill="#f4e4b3" stroke="#8a6d1b" />
          <path d="M10 10h10M10 15h10M10 20h7" stroke="#8a6d1b" />
        </ToolIcon>
      ),
    },
    {
      id: 'spotlight',
      label: 'Spotlight',
      icon: (
        <ToolIcon>
          <circle cx="16" cy="16" r="10" fill="#ffe08a" stroke="#c9a227" />
          <path d="M16 8v8l5 3" stroke="#8a6d1b" strokeWidth="2" fill="none" />
        </ToolIcon>
      ),
    },
    {
      id: 'console',
      label: 'Console',
      icon: (
        <ToolIcon>
          <rect x="4" y="6" width="24" height="20" rx="2" fill="#1f2933" />
          <path d="M8 12h6M8 17h12" stroke="#7dffa0" strokeWidth="2" />
        </ToolIcon>
      ),
    },
    {
      id: 'statistics',
      label: 'Statistics',
      icon: (
        <ToolIcon>
          <rect x="6" y="16" width="5" height="10" fill="#3d8ad6" />
          <rect x="13" y="10" width="5" height="16" fill="#2f9e44" />
          <rect x="20" y="6" width="5" height="20" fill="#d9480f" />
        </ToolIcon>
      ),
    },
    {
      id: 'hosts',
      label: 'Hosts',
      icon: (
        <ToolIcon>
          <circle cx="16" cy="16" r="11" fill="#4dabf7" />
          <path d="M5 16h22M16 5c4 4 4 18 0 22M16 5c-4 4-4 18 0 22" fill="none" stroke="#fff" />
        </ToolIcon>
      ),
    },
    {
      id: 'theater',
      label: 'Theater',
      icon: (
        <ToolIcon>
          <rect x="5" y="8" width="22" height="16" rx="2" fill="#212529" />
          <path d="M13 12l8 4-8 4z" fill="#fff" />
        </ToolIcon>
      ),
    },
    {
      id: 'help',
      label: 'Help',
      icon: (
        <ToolIcon>
          <circle cx="16" cy="16" r="11" fill="#fab005" />
          <text x="16" y="21" textAnchor="middle" fontSize="16" fontWeight="700" fill="#fff">
            ?
          </text>
        </ToolIcon>
      ),
    },
  ]

  if (era === 'v8') {
    return (
      <>
        <BearShareV8
          windowId={windowId}
          date={date}
          version={version}
          pane={pane}
          setPane={setPane}
          libraryTracks={libraryTracks}
          catalog={tracks}
          hits={hits}
          downloads={universe.downloads}
          playing={playing}
          playingTrack={playingTrack}
          selected={selected}
          setSelected={setSelected}
          draft={draft}
          setDraft={setDraft}
          query={query}
          libraryQuery={libraryQuery}
          setLibraryQuery={setLibraryQuery}
          volume={volume}
          setVolume={setVolume}
          elapsed={elapsed}
          durationLabel={playingTrack?.duration ?? '0:00'}
          paused={paused}
          fileError={fileError}
          urlDraft={urlDraft}
          setUrlDraft={setUrlDraft}
          urlBusy={urlBusy}
          onSearch={runSearch}
          onDownloadHit={downloadHit}
          onPlay={playTrack}
          onStep={stepTrack}
          onTogglePlay={() => {
            const audio = audioRef.current
            if (!audioSrc) {
              const trackId = selected ?? playing ?? libraryTracks[0]?.id ?? tracks[0]?.id
              if (trackId) playTrack(trackId)
              return
            }
            if (!audio) return
            if (audio.paused) void audio.play()
            else audio.pause()
          }}
          onStop={() => {
            audioRef.current?.pause()
            if (audioRef.current) audioRef.current.currentTime = 0
            setClock('00:00')
            setElapsed(0)
            setPaused(true)
          }}
          onSeek={(ratio) => {
            const audio = audioRef.current
            const total = audio?.duration && Number.isFinite(audio.duration) ? audio.duration : parseTrackSeconds(playingTrack?.duration ?? '')
            if (!audio || !total) return
            audio.currentTime = ratio * total
            setElapsed(audio.currentTime)
          }}
          onAddFiles={() => fileRef.current?.click()}
          onDropFiles={(files) => void addLocalFiles(files)}
          onDownloadUrl={() => void downloadFromUrl()}
          onPauseDownload={pauseDownload}
          onResumeDownload={resumeDownload}
          onCancelDownload={cancelDownload}
        />
        <input
          ref={fileRef}
          type="file"
          accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg"
          multiple
          hidden
          onChange={(event) => {
            void addLocalFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <audio className="bs8-audio" ref={audioRef} src={audioSrc ?? undefined} autoPlay={Boolean(audioSrc)} />
      </>
    )
  }

  return (
    <div className="bearshare bearshare-pro">
      <div className="bs-menuline">
        <MenuBar
          menus={[
            {
              label: 'File',
              items: [
                { label: 'New Search', onClick: () => runSearch('') },
                { label: 'Add MP3/WAV/OGG...', onClick: () => fileRef.current?.click() },
                { label: 'Download Address...', onClick: () => setPane('library') },
                { label: 'Open Music Folder', onClick: () => launchApp('explorer', { folderId: ensureMusicFolder(date) }) },
                { label: 'Open BearShare Folder', onClick: () => launchApp('explorer', { folderId: ensureBearShareFolder(date) }) },
                { label: 'Exit', onClick: () => useWindows.getState().close(windowId) },
              ],
            },
            {
              label: 'Edit',
              items: [
                {
                  label: 'Copy',
                  onClick: () => {
                    if (selectedHit) void navigator.clipboard?.writeText(selectedHit.fileName)
                  },
                },
                {
                  label: 'Select All',
                  onClick: () => {
                    if (hits[0]) setSelected(hits[0].id)
                  },
                },
              ],
            },
            {
              label: 'View',
              items: tools.map((tool) => ({ label: tool.label, onClick: () => setPane(tool.id) })),
            },
            { label: 'Setup', items: [{ label: 'Options', onClick: () => setAdvanced(true) }] },
            { label: 'Window', items: [{ label: 'Search', onClick: () => setPane('search') }, { label: 'Downloads', onClick: () => setPane('downloads') }] },
            { label: 'Favorites', items: history.map((item) => ({ label: item, onClick: () => runSearch(item) })) },
            { label: 'Help', items: [{ label: 'Help Topics', onClick: () => setPane('help') }, { label: 'About BearShare', onClick: () => setPane('help') }] },
          ]}
        />
        <div className="bs-player">
          <span className="bs-speaker" aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            aria-label="Volume"
            onChange={(event) => setVolume(Number(event.target.value))}
          />
          <button type="button" title="Previous" onClick={() => stepTrack(-1)}>
            |◄
          </button>
          <button
            type="button"
            title="Play"
            onClick={() => {
              const trackId = selectedHit?.trackId ?? playing ?? libraryTracks[0]?.id
              if (trackId) {
                setPlaying(trackId)
                setPane('theater')
              }
              void audioRef.current?.play()
            }}
          >
            ►
          </button>
          <button type="button" title="Pause" onClick={() => audioRef.current?.pause()}>
            ❚❚
          </button>
          <button
            type="button"
            title="Stop"
            onClick={() => {
              audioRef.current?.pause()
              if (audioRef.current) audioRef.current.currentTime = 0
              setClock('00:00')
            }}
          >
            ■
          </button>
          <button type="button" title="Next" onClick={() => stepTrack(1)}>
            ►|
          </button>
          <span className="bs-time">{clock}</span>
          <span className="bs-leds" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>
      <div className="bs-toolbar">
        {tools.map((tool) => (
          <button key={tool.id} type="button" className={pane === tool.id ? 'active' : ''} onClick={() => setPane(tool.id)}>
            {tool.icon}
            <span>{tool.label}</span>
          </button>
        ))}
      </div>
      {pane === 'search' && (
        <>
          <div className="bs-find">
            <label>
              Find
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && runSearch()}
              />
            </label>
            <label>
              Type:
              <select value={mediaType} onChange={(event) => setMediaType(event.target.value as MediaType)}>
                <option value="all">All</option>
                <option value="audio">Audio</option>
                <option value="video">Movies/Video</option>
                <option value="images">Images</option>
                <option value="docs">Documents</option>
              </select>
            </label>
            <button type="button" onClick={() => runSearch()}>
              Search
            </button>
            <button type="button" onClick={() => setAdvanced((value) => !value)}>
              Advanced...
            </button>
            <span className="bs-viewbtns">
              <button type="button" title="List">
                ☰
              </button>
              <button type="button" title="Details">
                ▤
              </button>
              <button type="button" title="Icons">
                ▦
              </button>
            </span>
          </div>
          {advanced && (
            <div className="bs-advanced">
              Busca avançada da rede simulada: o tipo escolhido filtra áudio, vídeo, imagens e documentos. Nenhum arquivo protegido é transferido.
            </div>
          )}
          <div className="bs-resultsbar">
            <strong>Results</strong>
            <select
              value={query}
              onChange={(event) => runSearch(event.target.value)}
              aria-label="Searches"
            >
              <option value={query}>{query ? `${query} ${hits.length} / ${hits.length}` : 'Searches'}</option>
              {history
                .filter((item) => item !== query)
                .map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
            </select>
            <button type="button" disabled={!selectedHit} onClick={() => selectedHit && downloadHit(selectedHit)}>
              Download
            </button>
            <button
              type="button"
              disabled={!selectedHit}
              onClick={() => {
                if (!selectedHit) return
                setHostNote(`${selectedHit.fileName} · ${selectedHit.sources} fontes · rank ${selectedHit.rank}`)
                setPane('hosts')
              }}
            >
              Browse Host
            </button>
            <button
              type="button"
              onClick={() => {
                if (!pausedResults) setFrozenHits(liveHits)
                setPausedResults((value) => !value)
              }}
            >
              {pausedResults ? 'Resume Results' : 'Pause Results'}
            </button>
          </div>
          <div className="bs-split">
            <div className="bs-tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>File Name</th>
                    <th>Size</th>
                    <th>Type</th>
                    <th>Sources</th>
                  </tr>
                </thead>
                <tbody>
                  {hits.map((hit) => (
                    <tr
                      key={hit.id}
                      className={selected === hit.id ? 'selected' : ''}
                      onClick={() => setSelected(hit.id)}
                      onDoubleClick={() => downloadHit(hit)}
                    >
                      <td className="bs-rankcell">
                        <span className="bs-rank">
                          <i style={{ width: `${hit.rank}%` }} />
                        </span>
                        <input type="checkbox" readOnly checked={selected === hit.id} tabIndex={-1} />
                      </td>
                      <td>
                        <span className="bs-plus">+</span>
                        {hit.fileName}
                      </td>
                      <td>{formatShareSize(hit.sizeBytes)}</td>
                      <td>{hit.type}</td>
                      <td>{hit.sources}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <aside className="bs-side">
              <div className="bs-sidehead">
                <strong>Searches</strong>
                <button type="button" onClick={() => setQuery('')}>
                  ×
                </button>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Keywords</th>
                    <th>Files / Sources</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {query && (
                    <tr>
                      <td>{query}</td>
                      <td>
                        {hits.length} / {hits.reduce((sum, item) => sum + item.sources, 0)}
                      </td>
                      <td>{pausedResults ? 'Paused' : hits.length ? 'Complete' : 'Searching'}</td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="bs-filters">
                <label>
                  Audio/Artist
                  <select defaultValue="*">
                    <option>*</option>
                  </select>
                </label>
                <label>
                  Audio/Album
                  <select defaultValue="*">
                    <option>*</option>
                  </select>
                </label>
                <label>
                  Type
                  <select defaultValue="*">
                    <option>*</option>
                  </select>
                </label>
                <select className="bs-all" value={extFilter} size={6} aria-label="Filtro" onChange={(event) => setExtFilter(event.target.value)}>
                  <option value="all">All ({hits.length})</option>
                  <option value=".mp3">.mp3</option>
                  <option value=".wav">.wav</option>
                  <option value=".ogg">.ogg</option>
                  <option value=".avi">.avi</option>
                  <option value=".mpg">.mpg</option>
                  <option value=".mpeg">.mpeg</option>
                  <option value=".wmv">.wmv</option>
                </select>
              </div>
            </aside>
          </div>
        </>
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg"
        multiple
        hidden
        onChange={(event) => {
          void addLocalFiles(event.target.files)
          event.target.value = ''
        }}
      />
      {pane === 'downloads' && (
        <div className="bs-pane">
          {fileError && <p className="bs-error">{fileError}</p>}
          <table>
            <thead>
              <tr>
                <th>File</th>
                <th>Progress</th>
                <th>Status</th>
                <th>Speed</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {universe.downloads.map((job) => (
                <tr key={job.id}>
                  <td>
                    {(() => {
                      const track = universe.tracks.find((item) => item.id === job.trackId)
                      const file = track?.fileId ? nodes[track.fileId] : undefined
                      return file?.name ?? track?.title
                    })()}
                  </td>
                  <td>
                    <span className="bearshare-bar">
                      <i style={{ width: `${job.progress}%` }} />
                    </span>
                    {job.progress}%
                  </td>
                  <td>{STATUS_LABEL[job.status] ?? job.status}</td>
                  <td>{job.status === 'downloading' ? job.speed : '—'}</td>
                  <td>
                    {job.status === 'downloading' && (
                      <button type="button" onClick={() => pauseDownload(job.id)}>
                        Pause
                      </button>
                    )}
                    {(job.status === 'paused' || job.status === 'queued') && (
                      <button type="button" onClick={() => resumeDownload(job.id)}>
                        Resume
                      </button>
                    )}
                    {job.status !== 'done' && job.status !== 'cancelled' && (
                      <button type="button" onClick={() => cancelDownload(job.id)}>
                        Cancel
                      </button>
                    )}
                    {job.status === 'done' && (
                      <button type="button" onClick={() => playTrack(job.trackId)}>
                        Play
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pane === 'uploads' && (
        <div className="bs-pane">
          <table>
            <thead>
              <tr>
                <th>Shared File</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {libraryTracks.map((track) => (
                <tr key={track.id}>
                  <td>
                    {track.artist} - {track.title}.{track.format.toLowerCase()}
                  </td>
                  <td>Sharing on the simulated network</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pane === 'library' && (
        <div className="bs-pane">
          <div className="bs-library-tools">
            <button type="button" onClick={() => fileRef.current?.click()}>
              Add MP3/WAV/OGG...
            </button>
            <button type="button" onClick={() => launchApp('explorer', { folderId: ensureMusicFolder(date) })}>
              Open folder
            </button>
          </div>
          <div className="bs-urlbar">
            <label>
              Address
              <input value={urlDraft} onChange={(event) => setUrlDraft(event.target.value)} placeholder="https://exemplo.com/faixa.mp3" />
            </label>
            <button type="button" disabled={urlBusy || !urlDraft.trim()} onClick={() => void downloadFromUrl()}>
              {urlBusy ? 'Downloading...' : 'Download'}
            </button>
          </div>
          {fileError && <p className="bs-error">{fileError}</p>}
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Artist</th>
                <th>Album</th>
                <th>Track</th>
                <th>Format</th>
                <th>Size</th>
                <th>Time</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {libraryTracks.map((track) => (
                <tr key={track.id}>
                  <td>{track.title}</td>
                  <td>{track.artist}</td>
                  <td>{track.album}</td>
                  <td>{track.trackNumber ?? ''}</td>
                  <td>{track.format}</td>
                  <td>{track.size}</td>
                  <td>{track.duration}</td>
                  <td>
                    <button type="button" onClick={() => playTrack(track.id)}>
                      Play
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pane === 'spotlight' && (
        <div className="bs-pane">
          <strong>Spotlight</strong>
          <p>Destaques da rede simulada desta data. Os arquivos são metadados originais da simulação.</p>
          <ul>
            {tracks.slice(0, 8).map((track) => (
              <li key={track.id}>
                {track.artist} — {track.title}
              </li>
            ))}
          </ul>
        </div>
      )}
      {pane === 'console' && (
        <div className="bs-pane bs-console">
          <p>Gnutella console · {version}</p>
          <p>Connected to {hosts.toLocaleString('en-US')} hosts.</p>
          <p>Query routing table updated.</p>
          <p>Real MP3/WAV files are saved in the BearShare folder.</p>
        </div>
      )}
      {pane === 'statistics' && (
        <div className="bs-pane">
          <p>Hosts: {hosts.toLocaleString('en-US')}</p>
          <p>Downloads ativos: {activeDownloads}</p>
          <p>Arquivos na biblioteca: {universe.library.length}</p>
          <p>Resultados da pesquisa atual: {hits.length}</p>
        </div>
      )}
      {pane === 'hosts' && (
        <div className="bs-pane">
          {hostNote && <p>{hostNote}</p>}
          {universe.characters.slice(0, 20).map((person) => (
            <p key={person.id}>
              {person.nick} · {person.city} · {person.status === 'offline' ? 'offline' : 'sharing'}
            </p>
          ))}
        </div>
      )}
      {pane === 'theater' && (
        <div className="bs-pane bs-theater">
          <strong>Theater</strong>
          <p>{playingTrack ? `Playing ${playingTrack.artist} - ${playingTrack.title}` : 'No file in the internal player.'}</p>
          {audioSrc ? <p>O player da barra superior controla esta faixa.</p> : <p>O arquivo ainda não está na pasta BearShare. A transferência concluída grava um WAV original nessa pasta.</p>}
          <button type="button" onClick={() => launchApp('explorer', { folderId: ensureBearShareFolder(date) })}>
            Open BearShare folder
          </button>
          <button type="button" onClick={() => launchApp('player')}>
            Open Windows Media Player
          </button>
        </div>
      )}
      {pane === 'help' && (
        <div className="bs-pane">
          <strong>{version}</strong>
          <p>Add MP3, WAV or OGG files, download a direct audio address, and keep the files in C:\Meus documentos\Minhas músicas.</p>
          <p>A pesquisa da rede continua simulada. Ao concluir um download de áudio, o BearShare grava um WAV original na pasta e o player toca essa faixa. Arquivos reais entram pela biblioteca ou por um endereço direto.</p>
          <p>O emblema desta janela é um desenho original do projeto.</p>
        </div>
      )}
      <audio ref={audioRef} src={audioSrc ?? undefined} autoPlay={Boolean(audioSrc)} />
      <footer className="bs-status">
        <span>(C:) 11 GB Free</span>
        <span>{libraryTracks.length ? `${libraryTracks.length} Shared Files` : 'No Shared Files'}</span>
        <span>{hosts.toLocaleString('en-US')}</span>
        <span>{activeDownloads ? '1.6 Kbps' : '0.0 Kbps'}</span>
        <span>{universe.downloads.length}</span>
        <span className="bs-online">{hosts.toLocaleString('en-US')}</span>
      </footer>
    </div>
  )
}
