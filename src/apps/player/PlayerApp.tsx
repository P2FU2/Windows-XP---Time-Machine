import { useEffect, useMemo, useRef, useState } from 'react'
import { MenuBar } from '../../os/menus/MenuBar'
import { playerVersionLabel } from '../../os/historical/catalog'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useVfs } from '../../os/vfs/store'
import { useWorld } from '../../world/store'
import { isAudioMime } from '../../shared/format'
import type { AppLaunchContext } from '../types'
import { PlayerEngine } from './engine'
import { collectPlayerTracks, ensurePlayerLibrary, ensureTrackWav, trackFromFileId } from './library'
import { formatClock, parseClock } from './wav'
import { DEFAULT_VIZ, VIZ_PRESETS, createVizState, drawVisualization, type VizId } from './visualizations'

type PlayerView = 'now' | 'guide' | 'rip' | 'library' | 'radio' | 'burn' | 'premium' | 'skins'
type SkinId = 'xp' | 'corporate' | 'revert'
type RepeatMode = 'off' | 'all' | 'one'

const TASKS: { id: PlayerView; label: string; icon: string }[] = [
  { id: 'now', label: 'Reproduzindo\nagora', icon: '/icons/xp/player.png' },
  { id: 'guide', label: 'Guia de\nmídia', icon: '/icons/xp/search.png' },
  { id: 'rip', label: 'Copiar\nde CD', icon: '/icons/xp/cd.png' },
  { id: 'library', label: 'Biblioteca\nde mídia', icon: '/icons/xp/music.png' },
  { id: 'radio', label: 'Sintonizador\nde rádio', icon: '/icons/xp/network.png' },
  { id: 'burn', label: 'Copiar para\nCD ou dispositivo', icon: '/icons/xp/cd.png' },
  { id: 'premium', label: 'Serviços\nPremium', icon: '/icons/xp/favorites.png' },
  { id: 'skins', label: 'Seletor de\naparência', icon: '/icons/xp/paint.png' },
]

const SKINS: { id: SkinId; name: string }[] = [
  { id: 'xp', name: 'Windows XP' },
  { id: 'corporate', name: 'Corporativo' },
  { id: 'revert', name: 'Reverter' },
]

const RADIO = [
  { id: 'r1', name: 'Rádio Campus 88.5', city: 'São Paulo', publishedAt: '2001-01-01' },
  { id: 'r2', name: 'Onda Livre FM', city: 'Rio de Janeiro', publishedAt: '2002-06-12' },
  { id: 'r3', name: 'Estação Pixel', city: 'Belo Horizonte', publishedAt: '2003-03-20' },
  { id: 'r4', name: 'Madrugada Digital', city: 'Curitiba', publishedAt: '2003-11-02' },
]

function Visualization({
  engine,
  viz,
  playing,
  title,
  artist,
  onCycle,
  onPick,
}: {
  engine: PlayerEngine
  viz: VizId
  playing: boolean
  title: string
  artist: string
  onCycle: () => void
  onPick: (id: VizId) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef(createVizState())
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    stateRef.current = createVizState()
  }, [viz])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    const started = performance.now()
    const fit = () => {
      const width = Math.max(1, Math.floor(canvas.clientWidth))
      const height = Math.max(1, Math.floor(canvas.clientHeight))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        stateRef.current.trail = null
      }
      return { width, height }
    }
    const observer = new ResizeObserver(() => {
      fit()
    })
    observer.observe(canvas)
    const draw = (now: number) => {
      const { width, height } = fit()
      const sample = engine.sample()
      drawVisualization(ctx, width, height, viz, sample, stateRef.current, (now - started) / 1000, { title, artist })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [artist, engine, playing, title, viz])

  const preset = VIZ_PRESETS.find((item) => item.id === viz)

  return (
    <div
      className="wmp-viz"
      onClick={onCycle}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
        setMenu({ x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY })
      }}
    >
      <canvas ref={canvasRef} className="wmp-viz-canvas" aria-hidden="true" />
      <span className="wmp-viz-name">
        {preset?.group}: {preset?.label}
      </span>
      {menu && (
        <div className="wmp-viz-menu" style={{ left: menu.x, top: menu.y }} onClick={(event) => event.stopPropagation()}>
          {VIZ_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === viz ? 'active' : ''}
              onClick={() => {
                onPick(item.id)
                setMenu(null)
              }}
            >
              {item.group}: {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function PlayerApp({ payload, setTitle }: AppLaunchContext) {
  const universe = useWorld((s) => s.universe)
  const nodes = useVfs((s) => s.nodes)
  const os = useSession((s) => s.settings.os)
  const date = useClock((s) => s.currentDateString())
  const [engine, setEngine] = useState<PlayerEngine | null>(null)

  const [ready, setReady] = useState(false)
  const [view, setView] = useState<PlayerView>('now')
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.78)
  const [muted, setMuted] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [skin, setSkin] = useState<SkinId>('xp')
  const [about, setAbout] = useState(false)
  const [openDlg, setOpenDlg] = useState(false)
  const [playlistOpen, setPlaylistOpen] = useState(true)
  const [eqOpen, setEqOpen] = useState(false)
  const [viz, setViz] = useState<VizId>(DEFAULT_VIZ)
  const [libraryFolder, setLibraryFolder] = useState('songs')
  const [status, setStatus] = useState('Parado')
  const loadedId = useRef<string | null>(null)

  const tracks = collectPlayerTracks()
  const current = tracks[index]
  const radios = RADIO.filter((station) => station.publishedAt <= date)
  const version = playerVersionLabel(os, date)
  const total = tracks.reduce((sum, track) => sum + (parseClock(track.duration) || duration || 0), 0)
  const audioFiles = useMemo(
    () => Object.values(nodes).filter((node) => node.kind === 'file' && !node.deleted && isAudioMime(node.mime, node.name)),
    [nodes],
  )

  useEffect(() => {
    const created = new PlayerEngine()
    setEngine(created)
    return () => {
      created.dispose()
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void ensurePlayerLibrary(date).then(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [date])

  useEffect(() => {
    engine?.setVolume(volume, muted)
  }, [engine, muted, volume])

  useEffect(() => {
    if (!engine) return
    const onTime = () => setElapsed(engine.audio.currentTime || 0)
    const onMeta = () => setDuration(Number.isFinite(engine.audio.duration) ? engine.audio.duration : 0)
    const onEnded = () => {
      if (repeat === 'one') {
        engine.seek(0)
        void engine.play()
        return
      }
      const next = shuffle ? Math.floor(Math.random() * Math.max(tracks.length, 1)) : index + 1
      if (next >= tracks.length) {
        if (repeat === 'all' && tracks.length > 0) {
          setIndex(0)
          setPlaying(true)
          return
        }
        setPlaying(false)
        setStatus('Parado')
        return
      }
      setIndex(next)
      setPlaying(true)
    }
    engine.audio.addEventListener('timeupdate', onTime)
    engine.audio.addEventListener('loadedmetadata', onMeta)
    engine.audio.addEventListener('ended', onEnded)
    return () => {
      engine.audio.removeEventListener('timeupdate', onTime)
      engine.audio.removeEventListener('loadedmetadata', onMeta)
      engine.audio.removeEventListener('ended', onEnded)
    }
  }, [engine, index, repeat, shuffle, tracks.length])

  useEffect(() => {
    if (!current) {
      setTitle('Windows Media Player')
      return
    }
    setTitle(playing ? `${current.artist} - ${current.title} - Windows Media Player` : 'Windows Media Player')
  }, [current, playing, setTitle])

  useEffect(() => {
    if (!payload.fileId || !ready) return
    const track = trackFromFileId(payload.fileId, date)
    if (!track) return
    const next = collectPlayerTracks().findIndex((item) => item.fileId === payload.fileId || item.id === track.id)
    if (next >= 0) {
      setIndex(next)
      setView('now')
      setPlaying(true)
    }
  }, [date, payload.fileId, ready])

  useEffect(() => {
    if (!ready || !current || !engine) return
    let cancelled = false
    const start = async () => {
      const fileId = current.fileId ?? (await ensureTrackWav(current, date))
      if (!fileId || cancelled) return
      const node = useVfs.getState().nodes[fileId]
      if (!node?.blobId) return
      if (loadedId.current !== current.id) {
        const url = await useVfs.getState().blobUrl(node.blobId)
        if (!url || cancelled) return
        setStatus('Abrindo...')
        await engine.load(url)
        loadedId.current = current.id
        setElapsed(0)
        setDuration(Number.isFinite(engine.audio.duration) ? engine.audio.duration : parseClock(current.duration))
      }
      if (cancelled) return
      if (playing) {
        try {
          await engine.play()
          setStatus('Reproduzindo')
        } catch {
          setPlaying(false)
          setStatus('Parado')
        }
      } else {
        engine.pause()
        setStatus(engine.audio.currentTime > 0.2 ? 'Pausado' : 'Parado')
      }
    }
    void start()
    return () => {
      cancelled = true
    }
  }, [current, date, engine, playing, ready])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === ' ' && (event.target as HTMLElement).tagName !== 'INPUT') {
        event.preventDefault()
        setPlaying((value) => !value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const playAt = (next: number) => {
    if (tracks.length === 0) return
    const wrapped = (next + tracks.length) % tracks.length
    if (wrapped !== index) loadedId.current = null
    setIndex(wrapped)
    setElapsed(0)
    setPlaying(true)
    setView('now')
  }

  const stop = () => {
    engine?.stop()
    setPlaying(false)
    setElapsed(0)
    setStatus('Parado')
  }

  const cycleViz = () => {
    const at = VIZ_PRESETS.findIndex((item) => item.id === viz)
    setViz(VIZ_PRESETS[(Math.max(0, at) + 1) % VIZ_PRESETS.length].id)
  }

  useEffect(() => {
    if (!VIZ_PRESETS.some((item) => item.id === viz)) setViz(DEFAULT_VIZ)
  }, [viz])

  const openFile = (fileId: string) => {
    const track = trackFromFileId(fileId, date)
    setOpenDlg(false)
    if (!track) return
    const next = collectPlayerTracks().findIndex((item) => item.fileId === fileId)
    playAt(next >= 0 ? next : 0)
  }

  if (!universe || !engine) return <div className="wmp">Abrindo o Windows Media Player...</div>

  return (
    <div className={`wmp skin-${skin}`}>
      <MenuBar
        menus={[
          {
            label: 'Arquivo',
            items: [
              { label: 'Abrir...', onClick: () => setOpenDlg(true) },
              { label: 'Abrir URL...', onClick: () => {
                const url = window.prompt('Endereço da faixa (http ou https)', 'https://')
                if (!url || !/^https?:\/\//i.test(url) || !engine) return
                void engine.load(url).then(() => engine.play()).then(() => {
                  setPlaying(true)
                  setStatus('Reproduzindo URL')
                  setView('now')
                }).catch(() => setStatus('Não foi possível abrir a URL'))
              } },
              { separator: true, label: 'sep-file' },
              { label: 'Fechar', onClick: stop },
              { label: 'Sair', onClick: stop },
            ],
          },
          {
            label: 'Exibir',
            items: [
              ...TASKS.map((task) => ({ label: task.label.replace('\n', ' '), onClick: () => setView(task.id) })),
              { separator: true, label: 'sep-view' },
              { label: playlistOpen ? 'Ocultar lista de reprodução' : 'Mostrar lista de reprodução', onClick: () => setPlaylistOpen((value) => !value) },
              { label: eqOpen ? 'Ocultar equalizador' : 'Equalizador gráfico', onClick: () => setEqOpen((value) => !value) },
            ],
          },
          {
            label: 'Reproduzir',
            items: [
              { label: playing ? 'Pausar' : 'Reproduzir', onClick: () => (playing ? setPlaying(false) : playAt(index)), disabled: tracks.length === 0 },
              { label: 'Parar', onClick: stop, disabled: tracks.length === 0 },
              { label: 'Anterior', onClick: () => playAt(index - 1), disabled: tracks.length === 0 },
              { label: 'Próximo', onClick: () => playAt(index + 1), disabled: tracks.length === 0 },
              { separator: true, label: 'sep-play' },
              { label: shuffle ? 'Aleatório: ligado' : 'Aleatório: desligado', onClick: () => setShuffle((value) => !value) },
              {
                label: repeat === 'off' ? 'Repetir: desligado' : repeat === 'all' ? 'Repetir: tudo' : 'Repetir: uma',
                onClick: () => setRepeat((value) => (value === 'off' ? 'all' : value === 'all' ? 'one' : 'off')),
              },
            ],
          },
          {
            label: 'Ferramentas',
            items: [
              { label: muted ? 'Ativar som' : 'Sem áudio', onClick: () => setMuted((value) => !value) },
              { label: 'Visualizações', onClick: cycleViz },
            ],
          },
          {
            label: 'Ajuda',
            items: [{ label: 'Sobre o Windows Media Player', onClick: () => setAbout(true) }],
          },
        ]}
      />

      <div className="wmp-toolbar">
        <button type="button" className="wmp-navbtn" onClick={() => setView('now')} aria-label="Voltar">
          ◀
        </button>
        <button type="button" className="wmp-navbtn" onClick={() => setView('library')} aria-label="Avançar">
          ▶
        </button>
        <div className="wmp-mode">
          <span>{TASKS.find((task) => task.id === view)?.label.replace('\n', ' ')}</span>
        </div>
      </div>

      <div className="wmp-main">
        <aside className="wmp-tasks">
          {TASKS.map((task) => (
            <button key={task.id} type="button" className={view === task.id ? 'active' : ''} onClick={() => setView(task.id)}>
              <img src={task.icon} alt="" />
              {task.label.split('\n').map((line) => (
                <span key={line}>{line}</span>
              ))}
            </button>
          ))}
        </aside>

        {view === 'now' && (
          <div className={`wmp-now ${playlistOpen ? '' : 'no-list'}`}>
            <section className="wmp-stage">
              <header>
                <strong>{current?.title ?? 'Windows Media Player'}</strong>
                <em>{current ? `${current.artist} — ${current.album}` : 'Nenhuma faixa na biblioteca'}</em>
              </header>
              <Visualization
                engine={engine}
                viz={viz}
                playing={playing && Boolean(current)}
                title={current?.title ?? ''}
                artist={current?.artist ?? ''}
                onCycle={cycleViz}
                onPick={setViz}
              />
              {eqOpen && <Equalizer engine={engine} playing={playing} />}
            </section>
            {playlistOpen && (
              <aside className="wmp-playlist">
                <div className="wmp-album">
                  <div className="wmp-cover" aria-hidden="true">
                    <svg viewBox="0 0 80 80">
                      <rect width="80" height="80" fill="#1d4f86" />
                      <circle cx="40" cy="40" r="22" fill="#0e2c52" stroke="#d7e8f8" />
                      <circle cx="40" cy="40" r="6" fill="#f2f7fc" />
                    </svg>
                  </div>
                  <strong>{current?.album ?? 'Lista de reprodução'}</strong>
                  <small>{current?.artist ?? 'Windows Media Player'}</small>
                </div>
                <ol>
                  {tracks.length === 0 && <li className="empty">Nenhuma música. Use Arquivo &gt; Abrir ou copie um WAV para Minhas músicas.</li>}
                  {tracks.map((track, i) => (
                    <li key={track.id}>
                      <button type="button" className={i === index ? 'active' : ''} onClick={() => playAt(i)}>
                        <span>
                          {i + 1}. {track.title}
                        </span>
                        <span>{track.duration}</span>
                      </button>
                    </li>
                  ))}
                </ol>
                <p className="wmp-total">
                  {tracks.length} itens · {formatClock(total)}
                </p>
              </aside>
            )}
          </div>
        )}

        {view === 'library' && (
          <div className="wmp-library">
            <aside>
              {[
                { id: 'now', label: 'Reproduzindo agora' },
                { id: 'songs', label: 'Todas as músicas' },
                { id: 'albums', label: 'Álbum' },
                { id: 'artists', label: 'Artista' },
                { id: 'videos', label: 'Todos os vídeos' },
                { id: 'playlists', label: 'Minhas seleções' },
                { id: 'radio', label: 'Rádio' },
              ].map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  className={libraryFolder === folder.id ? 'active' : ''}
                  onClick={() => {
                    setLibraryFolder(folder.id)
                    if (folder.id === 'now') setView('now')
                    if (folder.id === 'radio') setView('radio')
                  }}
                >
                  {folder.label}
                </button>
              ))}
            </aside>
            <div>
              <table>
                <thead>
                  <tr>
                    <th>Título</th>
                    <th>Artista</th>
                    <th>Álbum</th>
                    <th>Gênero</th>
                    <th>Duração</th>
                  </tr>
                </thead>
                <tbody>
                  {(libraryFolder === 'songs' || libraryFolder === 'now' || libraryFolder === 'albums' || libraryFolder === 'artists' ? tracks : []).map(
                    (track) => {
                      const i = tracks.findIndex((item) => item.id === track.id)
                      return (
                        <tr key={track.id} className={i === index ? 'selected' : ''} onDoubleClick={() => playAt(i)}>
                          <td>{track.title}</td>
                          <td>{track.artist}</td>
                          <td>{track.album}</td>
                          <td>{track.genre}</td>
                          <td>{track.duration}</td>
                        </tr>
                      )
                    },
                  )}
                </tbody>
              </table>
              <p>
                {libraryFolder === 'videos' || libraryFolder === 'playlists' ? 0 : tracks.length} itens · Tempo total:{' '}
                {formatClock(libraryFolder === 'videos' || libraryFolder === 'playlists' ? 0 : total)}
              </p>
            </div>
          </div>
        )}

        {view === 'guide' && (
          <div className="wmp-panel">
            <h2>Guia de mídia</h2>
            <p>Destaques da biblioteca local em {date}.</p>
            <ul>
              {tracks.slice(0, 8).map((track) => (
                <li key={track.id}>
                  <button type="button" onClick={() => playAt(tracks.findIndex((item) => item.id === track.id))}>
                    {track.artist} — {track.title}
                  </button>
                </li>
              ))}
              {tracks.length === 0 && <li>Nenhum destaque enquanto a biblioteca estiver vazia.</li>}
            </ul>
          </div>
        )}

        {view === 'rip' && (
          <div className="wmp-panel">
            <h2>Copiar de CD</h2>
            <p>Nenhum CD de áudio foi detectado na unidade virtual. As faixas da biblioteca já estão em WAV no disco.</p>
          </div>
        )}

        {view === 'radio' && (
          <div className="wmp-panel">
            <h2>Sintonizador de rádio</h2>
            <ul className="wmp-radio">
              {radios.map((station) => (
                <li key={station.id}>
                  <strong>{station.name}</strong>
                  <span>
                    {station.city} · no ar desde {station.publishedAt}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {view === 'burn' && (
          <div className="wmp-panel">
            <h2>Copiar para CD ou dispositivo</h2>
            <p>{tracks.length} faixa(s) na lista. A unidade de CD virtual está vazia.</p>
          </div>
        )}

        {view === 'premium' && (
          <div className="wmp-panel">
            <h2>Serviços Premium</h2>
            <p>Catálogo local da época. Nenhuma loja real é acessada.</p>
          </div>
        )}

        {view === 'skins' && (
          <div className="wmp-panel">
            <h2>Seletor de aparência</h2>
            <div className="wmp-skins">
              {SKINS.map((item) => (
                <button key={item.id} type="button" className={skin === item.id ? 'active' : ''} onClick={() => setSkin(item.id)}>
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="wmp-status">
        <span>{status}</span>
        <span>
          {formatClock(elapsed)} / {formatClock(duration || parseClock(current?.duration ?? '0:00'))}
        </span>
      </div>

      <div className="wmp-transport">
        <button type="button" className="wmp-play" onClick={() => (playing ? setPlaying(false) : playAt(index))} disabled={tracks.length === 0} aria-label={playing ? 'Pausar' : 'Reproduzir'}>
          {playing ? '❚❚' : '▶'}
        </button>
        <button type="button" onClick={stop} disabled={tracks.length === 0} aria-label="Parar">
          ■
        </button>
        <button type="button" onClick={() => playAt(index - 1)} disabled={tracks.length === 0} aria-label="Anterior">
          ⏮
        </button>
        <button type="button" onClick={() => playAt(index + 1)} disabled={tracks.length === 0} aria-label="Próximo">
          ⏭
        </button>
        <button type="button" onClick={() => setMuted((value) => !value)} aria-label={muted ? 'Ativar som' : 'Sem áudio'}>
          <img src={muted ? '/icons/xp/mute.png' : '/icons/xp/volume.png'} alt="" />
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={muted ? 0 : volume}
          onChange={(event) => {
            const next = Number(event.target.value)
            setVolume(next)
            setMuted(next === 0)
          }}
          aria-label="Volume"
        />
        <button type="button" className={shuffle ? 'on' : ''} onClick={() => setShuffle((value) => !value)} aria-label="Aleatório">
          ⇄
        </button>
        <button type="button" className={repeat !== 'off' ? 'on' : ''} onClick={() => setRepeat((value) => (value === 'off' ? 'all' : value === 'all' ? 'one' : 'off'))} aria-label="Repetir">
          ↻
        </button>
        <button type="button" className={playlistOpen ? 'on' : ''} onClick={() => setPlaylistOpen((value) => !value)} aria-label="Lista de reprodução">
          ☰
        </button>
        <label className="wmp-seek">
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={0.1}
            value={Math.min(elapsed, duration || 0)}
            disabled={!current}
            onChange={(event) => {
              const next = Number(event.target.value)
              engine.seek(next)
              setElapsed(next)
            }}
            aria-label="Posição"
          />
        </label>
      </div>

      {openDlg && (
        <div className="wmp-dialog" role="dialog" aria-label="Abrir">
          <strong>Abrir</strong>
          <ul>
            {audioFiles.map((file) => (
              <li key={file.id}>
                <button type="button" onClick={() => openFile(file.id)}>
                  {file.name}
                </button>
              </li>
            ))}
            {audioFiles.length === 0 && <li>Nenhum arquivo de áudio no disco.</li>}
          </ul>
          <button type="button" onClick={() => setOpenDlg(false)}>
            Cancelar
          </button>
        </div>
      )}

      {about && (
        <div className="wmp-about" role="dialog" aria-label="Sobre o Windows Media Player">
          <strong>Windows Media Player</strong>
          <p>{version}</p>
          <p>Reproduz arquivos WAV e MP3 da biblioteca local. As visualizações acompanham o áudio em reprodução. O botão direito na área de visualização escolhe o pacote.</p>
          <button type="button" onClick={() => setAbout(false)}>
            OK
          </button>
        </div>
      )}
    </div>
  )
}

function Equalizer({ engine, playing }: { engine: PlayerEngine; playing: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    const draw = () => {
      const width = Math.max(1, Math.floor(canvas.clientWidth))
      const height = Math.max(1, Math.floor(canvas.clientHeight))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      ctx.fillStyle = '#041018'
      ctx.fillRect(0, 0, width, height)
      const sample = engine.sample()
      const bands = 10
      const gap = 4
      const barW = (width - gap * (bands + 1)) / bands
      for (let i = 0; i < bands; i += 1) {
        const mag = playing ? (sample.freq[Math.floor((i / bands) * sample.freq.length)] ?? 0) / 255 : 0.08
        const h = mag * (height - 8)
        ctx.fillStyle = '#3ecf6a'
        ctx.fillRect(gap + i * (barW + gap), height - 4 - h, barW, h)
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [engine, playing])
  return <canvas ref={canvasRef} className="wmp-eq" aria-label="Equalizador gráfico" />
}
