import { useEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { MenuBar, type MenuDef } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import { sounds } from '../../shared/audio'
import type { DownloadJob, TrackMeta } from '../../world/types'
import { launchApp } from '../launch'
import { ensureBearShareFolder, ensureMusicFolder } from './audioFiles'
import {
  BEARSHARE_FRIENDS_KEY,
  BEARSHARE_PLAYLISTS_KEY,
  BEARSHARE_STARS_KEY,
  BEARSHARE_USER_KEY,
  formatBearTime,
  parseTrackSeconds,
  readStoredList,
  readStoredRatings,
  remainingBearTime,
  trackMatchesQuery,
  writeStoredList,
  writeStoredRatings,
} from './bearshareUi'

export type BearPane =
  | 'search'
  | 'downloads'
  | 'uploads'
  | 'library'
  | 'spotlight'
  | 'console'
  | 'statistics'
  | 'hosts'
  | 'theater'
  | 'help'
  | 'home'
  | 'purchased'
  | 'friends'
  | 'top25'
  | 'recent'
  | 'ipod'

export interface ShareHit {
  id: string
  fileName: string
  sizeBytes: number
  type: 'Audio' | 'Video' | 'Image' | 'Document'
  sources: number
  rank: number
  trackId?: string
}

const ICON = '/icons/bearshare'

const NAV: Array<{ id: BearPane | 'quick'; label: string; icon: string }> = [
  { id: 'library', label: 'My Library', icon: 'library.png' },
  { id: 'search', label: 'Search BearShare', icon: 'search.png' },
  { id: 'home', label: 'Home', icon: 'home.png' },
  { id: 'spotlight', label: 'Discover', icon: 'discover.png' },
  { id: 'theater', label: 'BearShare DJ', icon: 'dj.png' },
  { id: 'ipod', label: 'iPod/Mp3 Player', icon: 'ipod.png' },
  { id: 'quick', label: 'Quick Play', icon: 'quickplay.png' },
  { id: 'top25', label: 'Top 25', icon: 'top25.png' },
  { id: 'recent', label: 'Recently Downloaded', icon: 'recent.png' },
  { id: 'purchased', label: 'Purchased Content', icon: 'purchased.png' },
]

function desktopBounds() {
  const layer = document.querySelector('.window-layer') as HTMLElement | null
  if (layer) return { x: 0, y: 0, width: layer.clientWidth, height: layer.clientHeight }
  return { x: 0, y: 0, width: window.innerWidth, height: Math.max(240, window.innerHeight - 30) }
}

function RatingStars({
  value,
  onRate,
}: {
  value: number
  onRate?: (rating: number) => void
}) {
  return (
    <span className="bs8-rate">
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          className={rating <= value ? 'on' : ''}
          title={`${rating} estrela${rating > 1 ? 's' : ''}`}
          aria-label={`${rating} estrela${rating > 1 ? 's' : ''}`}
          onClick={(event) => {
            event.stopPropagation()
            onRate?.(rating === value ? 0 : rating)
          }}
        >
          <img src={`${ICON}/star.png`} alt="" />
        </button>
      ))}
    </span>
  )
}

function TrackTable({
  tracks,
  selected,
  playing,
  ratings,
  onSelect,
  onPlay,
  onRate,
}: {
  tracks: TrackMeta[]
  selected: string | null
  playing: string | null
  ratings: Record<string, number>
  onSelect: (id: string) => void
  onPlay: (id: string) => void
  onRate?: (id: string, rating: number) => void
}) {
  const blanks = Math.max(0, 18 - tracks.length)
  return (
    <div className="bs8-tablewrap">
    <table className="bs8-table">
      <thead>
        <tr>
          <th>Track Title</th>
          <th>Artist</th>
          <th>Album</th>
          <th>Length</th>
          <th>Track</th>
          <th>Rating</th>
        </tr>
      </thead>
      <tbody>
        {tracks.map((track) => (
          <tr
            key={track.id}
            className={`${selected === track.id ? 'selected' : ''} ${playing === track.id ? 'playing' : ''}`}
            onClick={() => onSelect(track.id)}
            onDoubleClick={() => onPlay(track.id)}
          >
            <td>{track.title}</td>
            <td>{track.artist}</td>
            <td>{track.album}</td>
            <td>{track.duration}</td>
            <td>{track.trackNumber ?? ''}</td>
            <td>
              <RatingStars value={ratings[track.id] ?? 0} onRate={onRate ? (rating) => onRate(track.id, rating) : undefined} />
            </td>
          </tr>
        ))}
        {Array.from({ length: blanks }, (_, index) => (
          <tr key={`blank-${index}`} className="blank">
            <td colSpan={6}>&nbsp;</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  )
}

export function BearShareV8({
  windowId,
  date,
  version,
  pane,
  setPane,
  libraryTracks,
  catalog,
  hits,
  downloads,
  playing,
  playingTrack,
  selected,
  setSelected,
  draft,
  setDraft,
  query,
  libraryQuery,
  setLibraryQuery,
  volume,
  setVolume,
  elapsed,
  durationLabel,
  paused,
  fileError,
  urlDraft,
  setUrlDraft,
  urlBusy,
  onSearch,
  onDownloadHit,
  onPlay,
  onStep,
  onTogglePlay,
  onStop,
  onSeek,
  onAddFiles,
  onDropFiles,
  onDownloadUrl,
  onPauseDownload,
  onResumeDownload,
  onCancelDownload,
}: {
  windowId: string
  date: string
  version: string
  pane: BearPane
  setPane: (pane: BearPane) => void
  libraryTracks: TrackMeta[]
  catalog: TrackMeta[]
  hits: ShareHit[]
  downloads: DownloadJob[]
  playing: string | null
  playingTrack: TrackMeta | null
  selected: string | null
  setSelected: (id: string | null) => void
  draft: string
  setDraft: (value: string) => void
  query: string
  libraryQuery: string
  setLibraryQuery: (value: string) => void
  volume: number
  setVolume: (value: number) => void
  elapsed: number
  durationLabel: string
  paused: boolean
  fileError: string
  urlDraft: string
  setUrlDraft: (value: string) => void
  urlBusy: boolean
  onSearch: (value?: string) => void
  onDownloadHit: (hit: ShareHit) => void
  onPlay: (id: string) => void
  onStep: (direction: number) => void
  onTogglePlay: () => void
  onStop: () => void
  onSeek: (ratio: number) => void
  onAddFiles: () => void
  onDropFiles: (files: FileList | File[]) => void
  onDownloadUrl: () => void
  onPauseDownload: (id: string) => void
  onResumeDownload: (id: string) => void
  onCancelDownload: (id: string) => void
}) {
  const windows = useWindows((s) => s.windows)
  const close = useWindows((s) => s.close)
  const minimize = useWindows((s) => s.minimize)
  const toggleMax = useWindows((s) => s.toggleMax)
  const move = useWindows((s) => s.move)
  const resize = useWindows((s) => s.resize)
  const win = windows.find((item) => item.id === windowId)
  const drag = useRef<{ dx: number; dy: number } | null>(null)
  const miniPrev = useRef<{ x: number; y: number; width: number; height: number } | null>(null)
  const [mini, setMini] = useState(false)
  const [signOpen, setSignOpen] = useState(false)
  const [user, setUser] = useState(() => localStorage.getItem(BEARSHARE_USER_KEY) ?? '')
  const [userDraft, setUserDraft] = useState(user)
  const [friendsOpen, setFriendsOpen] = useState(true)
  const [friends, setFriends] = useState(() => readStoredList(BEARSHARE_FRIENDS_KEY))
  const [friendDraft, setFriendDraft] = useState('')
  const [playlists, setPlaylists] = useState(() => readStoredList(BEARSHARE_PLAYLISTS_KEY))
  const [playlistName, setPlaylistName] = useState('')
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [ratings, setRatings] = useState(() => {
    const stored = readStoredRatings()
    if (Object.keys(stored).length) return stored
    const migrated: Record<string, number> = {}
    for (const id of readStoredList(BEARSHARE_STARS_KEY)) migrated[id] = 5
    return migrated
  })
  const [viewMode, setViewMode] = useState<'tracks' | 'artists'>('tracks')
  const [burnOpen, setBurnOpen] = useState(false)
  const [burnNote, setBurnNote] = useState('')
  const [showStarred, setShowStarred] = useState(false)
  const [dropOver, setDropOver] = useState(false)

  const visibleLibrary = useMemo(() => {
    return libraryTracks.filter((track) => {
      if (showStarred && !(ratings[track.id] > 0)) return false
      return trackMatchesQuery(track, libraryQuery)
    })
  }, [libraryQuery, libraryTracks, ratings, showStarred])

  const artistGroups = useMemo(() => {
    const groups = new Map<string, TrackMeta[]>()
    for (const track of visibleLibrary) {
      const key = track.artist || 'Unknown Artist'
      groups.set(key, [...(groups.get(key) ?? []), track])
    }
    return [...groups.entries()]
  }, [visibleLibrary])

  const recentTracks = useMemo(() => {
    const done = downloads.filter((job) => job.status === 'done').map((job) => job.trackId)
    return done
      .map((id) => libraryTracks.find((track) => track.id === id) ?? catalog.find((track) => track.id === id))
      .filter((item): item is TrackMeta => Boolean(item))
  }, [catalog, downloads, libraryTracks])

  const topTracks = catalog.slice(0, 25)
  const listed = playingTrack ? parseTrackSeconds(playingTrack.duration) : 0
  const total = listed > 0 ? listed : parseTrackSeconds(durationLabel)
  const progress = total > 0 ? Math.min(1, elapsed / total) : 0

  useEffect(() => {
    writeStoredList(BEARSHARE_FRIENDS_KEY, friends)
  }, [friends])

  useEffect(() => {
    writeStoredList(BEARSHARE_PLAYLISTS_KEY, playlists)
  }, [playlists])

  useEffect(() => {
    writeStoredRatings(ratings)
    writeStoredList(
      BEARSHARE_STARS_KEY,
      Object.keys(ratings).filter((id) => ratings[id] > 0),
    )
  }, [ratings])

  const startDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (!win || win.maximized) return
    if ((event.target as HTMLElement).closest('button, input, select, .menu-bar, .bs8-mini, .bs8-caption')) return
    drag.current = { dx: event.clientX - win.x, dy: event.clientY - win.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const enterMini = () => {
    if (!win) return
    if (!mini) {
      miniPrev.current = { x: win.x, y: win.y, width: win.width, height: win.height }
      if (win.maximized) toggleMax(windowId, desktopBounds())
      resize(windowId, { x: win.x, y: win.y, width: Math.max(520, win.minWidth), height: 118 })
      setMini(true)
    } else {
      const prev = miniPrev.current
      if (prev) resize(windowId, prev)
      setMini(false)
    }
    sounds.click()
  }

  const leaveMini = () => {
    if (!mini || !win) return
    const prev = miniPrev.current
    if (prev) resize(windowId, prev)
    setMini(false)
  }

  const menus: MenuDef[] = [
    {
      label: 'File',
      items: [
        { label: 'Add Files to Library...', onClick: onAddFiles },
        { label: 'Download Address...', onClick: () => setPane('ipod') },
        { label: 'New Playlist...', onClick: () => setPlaylistOpen(true) },
        { label: 'Open Music Folder', onClick: () => launchApp('explorer', { folderId: ensureMusicFolder(date) }) },
        { label: 'Open BearShare Folder', onClick: () => launchApp('explorer', { folderId: ensureBearShareFolder(date) }) },
        { separator: true, label: '' },
        { label: 'Exit', onClick: () => close(windowId) },
      ],
    },
    {
      label: 'View',
      items: [
        { label: 'My Library', onClick: () => setPane('library') },
        { label: 'Search BearShare', onClick: () => setPane('search') },
        { label: 'Downloads', onClick: () => setPane('downloads') },
        { label: 'Mini mode', checked: mini, onClick: enterMini },
      ],
    },
    {
      label: 'Play',
      items: [
        { label: paused ? 'Play' : 'Pause', onClick: onTogglePlay },
        { label: 'Stop', onClick: onStop },
        { label: 'Previous', onClick: () => onStep(-1) },
        { label: 'Next', onClick: () => onStep(1) },
        { label: 'Quick Play', onClick: () => quickPlay() },
      ],
    },
    {
      label: 'Tools',
      items: [
        { label: 'Start DJ', onClick: () => startDj() },
        { label: 'Burn Playlist...', onClick: () => setBurnOpen(true) },
        { label: 'Options', onClick: () => setPane('help') },
      ],
    },
    {
      label: 'Help',
      items: [
        { label: 'Help Topics', onClick: () => setPane('help') },
        { label: `About ${version}`, onClick: () => setPane('help') },
      ],
    },
  ]

  const quickPlay = () => {
    const pool = libraryTracks.length ? libraryTracks : catalog
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (pick) onPlay(pick.id)
    setPane('library')
  }

  const startDj = () => {
    const pool = [...(libraryTracks.length ? libraryTracks : catalog)]
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    if (pool[0]) onPlay(pool[0].id)
    setPane('theater')
  }

  const signIn = () => {
    const name = userDraft.trim()
    if (!name) return
    localStorage.setItem(BEARSHARE_USER_KEY, name)
    setUser(name)
    setSignOpen(false)
    sounds.asterisk()
  }

  const signOut = () => {
    localStorage.removeItem(BEARSHARE_USER_KEY)
    setUser('')
    setUserDraft('')
    sounds.click()
  }

  const addPlaylist = () => {
    const name = playlistName.trim()
    if (!name) return
    setPlaylists((prev) => (prev.includes(name) ? prev : [...prev, name]))
    setPlaylistName('')
    setPlaylistOpen(false)
    setPane('library')
  }

  const addFriend = () => {
    if (!user) {
      setSignOpen(true)
      return
    }
    const name = friendDraft.trim()
    if (!name) return
    setFriends((prev) => (prev.includes(name) ? prev : [...prev, name]))
    setFriendDraft('')
  }

  const rateTrack = (id: string, rating: number) => {
    setRatings((prev) => {
      const next = { ...prev }
      if (rating <= 0) delete next[id]
      else next[id] = rating
      return next
    })
  }

  const acceptDrop = (event: ReactDragEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setDropOver(false)
    if (event.dataTransfer.files?.length) onDropFiles(event.dataTransfer.files)
  }

  const burnPlaylist = () => {
    const folderId = ensureMusicFolder(date)
    const lines = ['#EXTM3U', ...libraryTracks.map((track) => `${track.artist} - ${track.title}`)]
    void import('../../os/vfs/store').then(({ useVfs }) => {
      useVfs.getState().mkfile(folderId, 'BearShare-playlist.m3u', date, lines.join('\n'))
      setBurnNote('A lista foi gravada em Minhas músicas\\BearShare-playlist.m3u. Este computador virtual não tem gravador de CD.')
      launchApp('explorer', { folderId })
    })
  }

  const heading =
    pane === 'library'
      ? 'My Library'
      : pane === 'search'
        ? 'Search BearShare'
        : pane === 'home'
          ? 'Home'
          : pane === 'spotlight'
            ? 'Discover'
            : pane === 'theater'
              ? 'BearShare DJ'
              : pane === 'ipod'
                ? 'iPod/Mp3 Player'
                : pane === 'top25'
                  ? 'Top 25'
                  : pane === 'recent'
                    ? 'Recently Downloaded'
                    : pane === 'purchased'
                      ? 'Purchased Content'
                      : pane === 'friends' || pane === 'hosts'
                        ? 'My Friends'
                        : pane === 'downloads'
                          ? 'Downloads'
                          : pane === 'help'
                            ? 'Help'
                            : 'My Library'

  return (
    <div
      className={`bearshare-v8 ${mini ? 'mini' : ''} ${dropOver ? 'drop' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setDropOver(true)
      }}
      onDragLeave={() => setDropOver(false)}
      onDrop={acceptDrop}
    >
      <div
        className="bs8-chrome"
        onPointerDown={startDrag}
        onPointerMove={(event) => {
          if (!drag.current || !win) return
          move(windowId, event.clientX - drag.current.dx, event.clientY - drag.current.dy)
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onDoubleClick={() => toggleMax(windowId, desktopBounds())}
      >
        <MenuBar menus={menus} />
        <strong className="bs8-title">BearShare</strong>
        <button type="button" className="bs8-mini" onClick={enterMini}>
          Mini mode
        </button>
        <div className="bs8-caption">
          <button type="button" aria-label="Minimizar" onClick={() => minimize(windowId)}>
            _
          </button>
          <button type="button" aria-label={win?.maximized ? 'Restaurar' : 'Maximizar'} onClick={() => toggleMax(windowId, desktopBounds())}>
            {win?.maximized ? '❐' : '□'}
          </button>
          <button type="button" className="close" aria-label="Fechar" onClick={() => close(windowId)}>
            ×
          </button>
        </div>
      </div>

      <div className="bs8-player">
        <div className="bs8-transport">
          <button type="button" title="Previous" onClick={() => onStep(-1)}>
            <img src={`${ICON}/prev.png`} alt="" />
          </button>
          <button type="button" title={paused ? 'Play' : 'Pause'} onClick={onTogglePlay}>
            <img src={`${ICON}/${paused ? 'play' : 'pause'}.png`} alt="" />
          </button>
          <button type="button" title="Next" onClick={() => onStep(1)}>
            <img src={`${ICON}/next.png`} alt="" />
          </button>
          <button type="button" title="Stop" onClick={onStop}>
            <img src={`${ICON}/stop.png`} alt="" />
          </button>
          <img className="bs8-speaker" src={`${ICON}/speaker.png`} alt="" />
          <input type="range" min={0} max={100} value={volume} aria-label="Volume" onChange={(event) => setVolume(Number(event.target.value))} />
        </div>
        <div className="bs8-now">
          <img src={`${ICON}/note.png`} alt="" />
          <div className="bs8-now-main">
            <div className="bs8-now-title">{playingTrack ? playingTrack.title : 'BearShare'}</div>
            <div className="bs8-now-times">
              <span>{formatBearTime(elapsed)}</span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                aria-label="Progress"
                onChange={(event) => onSeek(Number(event.target.value) / 1000)}
              />
              <span>{playingTrack ? remainingBearTime(elapsed, total > 0 ? formatBearTime(total) : playingTrack.duration) : durationLabel || '0:00'}</span>
            </div>
          </div>
        </div>
        <button type="button" className="bs8-dj" onClick={startDj}>
          Start DJ
        </button>
        <div className="bs8-art">
          <img src={`${ICON}/art.png`} alt="" />
          <span>Total tracks: {libraryTracks.length}</span>
        </div>
      </div>

      {!mini && (
        <div className="bs8-body">
          <aside className="bs8-side">
            <button type="button" className="bs8-signin" onClick={() => { leaveMini(); setSignOpen(true) }}>
              <i className={user ? 'on' : ''} />
              <img src={`${ICON}/signin.png`} alt="" />
              {user || 'Sign In'}
            </button>
            <nav>
              {NAV.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={pane === item.id ? 'active' : ''}
                  onClick={() => {
                    if (item.id === 'quick') {
                      quickPlay()
                      return
                    }
                    setPane(item.id)
                  }}
                >
                  <img src={`${ICON}/${item.icon}`} alt="" />
                  {item.label}
                </button>
              ))}
              <button type="button" className={`bs8-friends ${pane === 'friends' ? 'active' : ''}`} onClick={() => setFriendsOpen((value) => !value)}>
                <img src={`${ICON}/friends.png`} alt="" />
                My Friends
              </button>
              {friendsOpen && (
                <div className="bs8-friendlist">
                  {user ? (
                    friends.length ? (
                      friends.map((name) => <p key={name}>{name}</p>)
                    ) : (
                      <p>No friends added yet.</p>
                    )
                  ) : (
                    <p>Sign in to view your Friends list</p>
                  )}
                </div>
              )}
              {playlists.map((name) => (
                <button key={name} type="button" className="playlist" onClick={() => setPane('library')}>
                  {name}
                </button>
              ))}
            </nav>
            <div className="bs8-sidefoot">
              <button type="button" onClick={() => setPlaylistOpen(true)}>
                + New Playlist
              </button>
              <button
                type="button"
                onClick={() => {
                  setPane('friends')
                  if (!user) setSignOpen(true)
                }}
              >
                + Add a Friend
              </button>
            </div>
          </aside>

          <section className="bs8-main">
            <div className="bs8-mainhead">
              <h2>{heading}</h2>
              {(pane === 'library' || pane === 'ipod' || pane === 'recent' || pane === 'top25') && (
                <select value={viewMode} onChange={(event) => setViewMode(event.target.value as 'tracks' | 'artists')} aria-label="Show Artists">
                  <option value="tracks">Show Tracks</option>
                  <option value="artists">Show Artists</option>
                </select>
              )}
              <label className="bs8-search">
                <input aria-label="Search"
                  value={pane === 'search' ? draft : libraryQuery}
                  onChange={(event) => (pane === 'search' ? setDraft(event.target.value) : setLibraryQuery(event.target.value))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && pane === 'search') onSearch()
                  }}
                  placeholder="Search"
                />
                {(pane === 'search' ? draft : libraryQuery) && (
                  <button
                    type="button"
                    aria-label="Clear"
                    onClick={() => {
                      if (pane === 'search') {
                        setDraft('')
                        onSearch('')
                      } else setLibraryQuery('')
                    }}
                  >
                    ×
                  </button>
                )}
              </label>
              <button type="button" className={`bs8-star ${showStarred ? 'on' : ''}`} title="Favorites" onClick={() => setShowStarred((value) => !value)}>
                <img src={`${ICON}/star.png`} alt="" />
              </button>
            </div>

            {fileError && <p className="bs8-error">{fileError}</p>}

            {pane === 'library' &&
              (viewMode === 'artists' ? (
                <div className="bs8-artists">
                  {artistGroups.map(([artist, tracks]) => (
                    <div key={artist}>
                      <strong>{artist}</strong>
                      <TrackTable tracks={tracks} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />
                    </div>
                  ))}
                  {!artistGroups.length && <TrackTable tracks={[]} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />}
                </div>
              ) : (
                <TrackTable tracks={visibleLibrary} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />
              ))}

            {pane === 'search' && (
              <div className="bs8-searchpane">
                <div className="bs8-searchbar">
                  <button type="button" onClick={() => onSearch()}>
                    Search
                  </button>
                  <span>{query ? `${hits.length} results` : 'Type a song, artist or album'}</span>
                </div>
                <table className="bs8-table">
                  <thead>
                    <tr>
                      <th>Track Title</th>
                      <th>Artist</th>
                      <th>Album</th>
                      <th>Length</th>
                      <th>Track</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hits.map((hit, index) => {
                      const track = hit.trackId ? catalog.find((item) => item.id === hit.trackId) : undefined
                      return (
                        <tr
                          key={hit.id}
                          className={selected === hit.id ? 'selected' : ''}
                          onClick={() => setSelected(hit.id)}
                          onDoubleClick={() => onDownloadHit(hit)}
                        >
                          <td>{track?.title ?? hit.fileName}</td>
                          <td>{track?.artist ?? hit.type}</td>
                          <td>{track?.album ?? `${hit.sources} sources`}</td>
                          <td>{track?.duration ?? hit.rank}</td>
                          <td>{index + 1}</td>
                        </tr>
                      )
                    })}
                    {Array.from({ length: Math.max(0, 14 - hits.length) }, (_, index) => (
                      <tr key={`sblank-${index}`} className="blank">
                        <td colSpan={5}>&nbsp;</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="bs8-searchactions">
                  <button
                    type="button"
                    disabled={!hits.find((item) => item.id === selected)}
                    onClick={() => {
                      const hit = hits.find((item) => item.id === selected)
                      if (hit) onDownloadHit(hit)
                    }}
                  >
                    Download
                  </button>
                </div>
              </div>
            )}

            {pane === 'home' && (
              <div className="bs8-copy">
                <p>Welcome to BearShare. Play tracks from My Library, search the simulated network, or start DJ.</p>
                <ul>
                  {catalog.slice(0, 8).map((track) => (
                    <li key={track.id}>
                      <button type="button" onClick={() => onPlay(track.id)}>
                        {track.artist} — {track.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pane === 'spotlight' && (
              <div className="bs8-copy">
                <p>Discover highlights from this date. Files stay as original simulation metadata until you download audio.</p>
                <TrackTable tracks={catalog.slice(0, 12)} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />
              </div>
            )}

            {pane === 'theater' && (
              <div className="bs8-copy">
                <p>{playingTrack ? `DJ is playing ${playingTrack.artist} — ${playingTrack.title}` : 'Start DJ to shuffle the library.'}</p>
                <button type="button" onClick={startDj}>
                  Start DJ
                </button>
                <button type="button" onClick={() => launchApp('player')}>
                  Open Windows Media Player
                </button>
              </div>
            )}

            {pane === 'ipod' && (
              <div className="bs8-copy">
                <div className="bs8-searchbar">
                  <button type="button" onClick={onAddFiles}>
                    Add MP3/WAV/OGG...
                  </button>
                  <button type="button" onClick={() => launchApp('explorer', { folderId: ensureMusicFolder(date) })}>
                    Open folder
                  </button>
                </div>
                <div className="bs8-searchbar">
                  <input value={urlDraft} onChange={(event) => setUrlDraft(event.target.value)} placeholder="https://exemplo.com/faixa.mp3" />
                  <button type="button" disabled={urlBusy || !urlDraft.trim()} onClick={onDownloadUrl}>
                    {urlBusy ? 'Downloading...' : 'Download'}
                  </button>
                </div>
                <TrackTable tracks={visibleLibrary} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />
              </div>
            )}

            {pane === 'top25' && <TrackTable tracks={topTracks} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />}

            {pane === 'recent' && <TrackTable tracks={recentTracks} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />}

            {pane === 'purchased' && (
              <div className="bs8-copy">
                <p>Purchased Content stays empty. This simulation does not sell or host a commercial music store.</p>
                <TrackTable tracks={[]} selected={selected} playing={playing} ratings={ratings} onSelect={setSelected} onPlay={onPlay} onRate={rateTrack} />
              </div>
            )}

            {(pane === 'friends' || pane === 'hosts') && (
              <div className="bs8-copy">
                {user ? (
                  <>
                    <p>Friends list for {user}. Names stay on this computer.</p>
                    <div className="bs8-searchbar">
                      <input value={friendDraft} onChange={(event) => setFriendDraft(event.target.value)} placeholder="Friend name" />
                      <button type="button" onClick={addFriend}>
                        Add a Friend
                      </button>
                    </div>
                    <ul>
                      {friends.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>Sign in to view your Friends list</p>
                )}
              </div>
            )}

            {pane === 'downloads' && (
              <table className="bs8-table">
                <thead>
                  <tr>
                    <th>Track Title</th>
                    <th>Progress</th>
                    <th>Status</th>
                    <th>Speed</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {downloads.map((job) => {
                    const track = catalog.find((item) => item.id === job.trackId) ?? libraryTracks.find((item) => item.id === job.trackId)
                    return (
                      <tr key={job.id}>
                        <td>{track?.title ?? job.trackId}</td>
                        <td>{job.progress}%</td>
                        <td>{job.status}</td>
                        <td>{job.status === 'downloading' ? job.speed : '—'}</td>
                        <td>
                          {job.status === 'downloading' && (
                            <button type="button" onClick={() => onPauseDownload(job.id)}>
                              Pause
                            </button>
                          )}
                          {(job.status === 'paused' || job.status === 'queued') && (
                            <button type="button" onClick={() => onResumeDownload(job.id)}>
                              Resume
                            </button>
                          )}
                          {job.status !== 'done' && job.status !== 'cancelled' && (
                            <button type="button" onClick={() => onCancelDownload(job.id)}>
                              Cancel
                            </button>
                          )}
                          {job.status === 'done' && (
                            <button type="button" onClick={() => onPlay(job.trackId)}>
                              Play
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {!downloads.length && (
                    <tr className="blank">
                      <td colSpan={5}>No downloads</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}

            {pane === 'help' && (
              <div className="bs8-copy">
                <strong>{version}</strong>
                <p>Add MP3, WAV or OGG files, search the library by title, artist, album or track, rate songs with stars, and keep audio in C:\Meus documentos\Minhas músicas.</p>
                <p>The emblem and icons in this window are original drawings for this project.</p>
              </div>
            )}

            <div className="bs8-mainfoot">
              <button type="button" onClick={() => setPane('downloads')}>
                <img src={`${ICON}/download.png`} alt="" />
                Downloads
              </button>
              <button type="button" onClick={() => setBurnOpen(true)}>
                <img src={`${ICON}/disc.png`} alt="" />
                Burn
              </button>
            </div>
          </section>
        </div>
      )}

      {signOpen && (
        <div className="bs8-dialog">
          <strong>{user ? 'Account' : 'Sign In'}</strong>
          {user ? (
            <>
              <p>Signed in as {user} on this computer.</p>
              <div className="bs8-searchbar">
                <button type="button" onClick={signOut}>
                  Sign Out
                </button>
                <button type="button" onClick={() => setSignOpen(false)}>
                  Close
                </button>
              </div>
            </>
          ) : (
            <>
              <label>
                Name
                <input value={userDraft} onChange={(event) => setUserDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && signIn()} />
              </label>
              <p>The account stays on this computer. There is no remote BearShare login.</p>
              <div className="bs8-searchbar">
                <button type="button" onClick={signIn}>
                  Sign In
                </button>
                <button type="button" onClick={() => setSignOpen(false)}>
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {playlistOpen && (
        <div className="bs8-dialog">
          <strong>New Playlist</strong>
          <label>
            Name
            <input value={playlistName} onChange={(event) => setPlaylistName(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && addPlaylist()} />
          </label>
          <div className="bs8-searchbar">
            <button type="button" onClick={addPlaylist}>
              Create
            </button>
            <button type="button" onClick={() => setPlaylistOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {burnOpen && (
        <div className="bs8-dialog">
          <strong>Burn</strong>
          <p>Save the current library as a playlist file. A real CD burner is not available in this virtual computer.</p>
          {burnNote && <p>{burnNote}</p>}
          <div className="bs8-searchbar">
            <button type="button" onClick={burnPlaylist} disabled={!libraryTracks.length}>
              Save playlist
            </button>
            <button type="button" onClick={() => setBurnOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
