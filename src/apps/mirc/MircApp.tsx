import { useEffect, useMemo, useRef, useState } from 'react'
import { sounds } from '../../shared/audio'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useWorld } from '../../world/store'
import type { Character } from '../../world/types'
import type { AppLaunchContext } from '../types'
import { HistoricalBanner } from '../HistoricalBanner'
import { normalizeChannel, parseMircInput } from './commands'

type LineKind = 'sys' | 'chat' | 'action' | 'notice'

interface IrcLine {
  id: string
  kind: LineKind
  from?: string
  text: string
}

interface ChannelState {
  name: string
  topic: string
  nicks: string[]
  lines: IrcLine[]
}

const SERVERS = [
  { id: 'irc.batepapo.local', label: 'BatePapo IRC', port: 6667 },
  { id: 'irc.brasil.local', label: 'BrasilNET', port: 6667 },
  { id: 'irc.games.local', label: 'GamesNET', port: 6667 },
]

const CHANNEL_SEED: { name: string; topic: string; users: number }[] = [
  { name: '#brasil', topic: 'Bate-papo geral. Sem flood e sem divulgação.', users: 42 },
  { name: '#batepapo', topic: 'Sala livre. Cumprimente ao entrar.', users: 28 },
  { name: '#jogos', topic: 'CS, Tibia, Gunbound e o que estiver no HD.', users: 19 },
  { name: '#musicas', topic: 'Pedidos e links de rádio. Sem arquivo protegido.', users: 15 },
  { name: '#ajuda', topic: 'Dúvidas de mIRC, modem e Windows.', users: 9 },
  { name: '#orkut', topic: 'Quem ainda entra no Orkut depois da escola.', users: 11 },
]

function lineId(): string {
  return `irc_${Math.random().toString(36).slice(2, 9)}`
}

function mircVersion(date: string): string {
  if (date >= '2010-02-12') return 'mIRC 7.1'
  if (date >= '2008-07-30') return 'mIRC 6.33'
  if (date >= '2007-08-16') return 'mIRC 6.3'
  return 'mIRC 6.21'
}

function pickNicks(characters: Character[], count: number, extra: string[] = []): string[] {
  const pool = characters.filter((item) => item.status !== 'offline').map((item) => item.nick)
  const chosen = [...extra]
  for (const nick of pool) {
    if (chosen.length >= count) break
    if (!chosen.includes(nick)) chosen.push(nick)
  }
  return chosen
}

export function MircLogo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="4" width="28" height="22" rx="3" fill="#1d4f91" />
      <rect x="5" y="7" width="22" height="14" fill="#dcecff" />
      <path d="M8 12h10M8 16h14" stroke="#1d4f91" strokeWidth="1.6" />
      <path d="M10 26h12l-2 3h-8z" fill="#163e74" />
    </svg>
  )
}

export function MircApp({ setTitle }: AppLaunchContext) {
  const user = useSession((s) => s.user)
  const universe = useWorld((s) => s.universe)
  const date = useClock((s) => s.currentDateString())
  const defaultNick = (user.nickname || user.username || 'Visitante').replace(/\s+/g, '').slice(0, 16)
  const [connectOpen, setConnectOpen] = useState(true)
  const [favoritesOpen, setFavoritesOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [favoritePick, setFavoritePick] = useState(CHANNEL_SEED[0]!.name)
  const [menu, setMenu] = useState('')
  const [compact, setCompact] = useState(false)
  const [nick, setNick] = useState(defaultNick)
  const [altNick, setAltNick] = useState(`${defaultNick}_`)
  const [fullName, setFullName] = useState(user.name || defaultNick)
  const [email, setEmail] = useState(`${user.username || 'user'}@outlook.local`)
  const [server, setServer] = useState(SERVERS[0]!.id)
  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [active, setActive] = useState('status')
  const [draft, setDraft] = useState('')
  const [statusLines, setStatusLines] = useState<IrcLine[]>([])
  const [channels, setChannels] = useState<Record<string, ChannelState>>({})
  const [queries, setQueries] = useState<Record<string, IrcLine[]>>({})
  const logRef = useRef<HTMLDivElement>(null)
  const version = mircVersion(date)

  const characters = useMemo(() => universe?.characters ?? [], [universe])
  const windows = useMemo(() => ['status', ...Object.keys(channels), ...Object.keys(queries)], [channels, queries])

  useEffect(() => {
    setTitle(connected ? `${version} — ${server}` : version)
  }, [connected, server, setTitle, version])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [active, channels, queries, statusLines])

  useEffect(() => {
    if (!connected) return
    const timer = window.setInterval(() => {
      const open = Object.keys(channels)
      if (open.length === 0 || characters.length === 0) return
      const channelName = open[Math.floor(Math.random() * open.length)]
      const channel = channelName ? channels[channelName] : undefined
      if (!channel) return
      const speaker = channel.nicks.find((item) => item !== nick) ?? characters[0]?.nick
      if (!speaker) return
      const phrases = ['alguém no CS?', 'to caindo', 'qual a música?', 'eae', 'alguém de SP?', 'to no discado ainda kkk']
      const text = phrases[Math.floor(Math.random() * phrases.length)] ?? 'oi'
      setChannels((prev) => {
        const current = prev[channel.name]
        if (!current) return prev
        return {
          ...prev,
          [channel.name]: { ...current, lines: [...current.lines, { id: lineId(), kind: 'chat', from: speaker, text }] },
        }
      })
    }, 7000)
    return () => window.clearInterval(timer)
  }, [channels, characters, connected, nick])

  const pushStatus = (text: string, kind: LineKind = 'sys') => {
    setStatusLines((prev) => [...prev, { id: lineId(), kind, text }])
  }

  const joinChannel = (raw: string) => {
    const name = normalizeChannel(raw)
    if (!name) return
    const seed = CHANNEL_SEED.find((item) => item.name === name)
    setChannels((prev) => {
      if (prev[name]) return prev
      const nicks = pickNicks(characters, Math.min(12, seed?.users ?? 8), [nick])
      return {
        ...prev,
        [name]: {
          name,
          topic: seed?.topic ?? `Canal ${name}`,
          nicks,
          lines: [
            { id: lineId(), kind: 'sys', text: `* ${nick} entrou em ${name}` },
            { id: lineId(), kind: 'notice', text: `Tópico: ${seed?.topic ?? `Canal ${name}`}` },
            { id: lineId(), kind: 'sys', text: `* ${nicks.length} usuários em ${name}` },
          ],
        },
      }
    })
    setActive(name)
    setFavoritesOpen(false)
    setListOpen(false)
  }

  const partChannel = (name: string) => {
    setChannels((prev) => {
      const next = { ...prev }
      delete next[name]
      return next
    })
    setActive('status')
  }

  const connect = () => {
    if (!nick.trim()) return
    setConnecting(true)
    setConnectOpen(false)
    pushStatus(`* Connecting to ${server} (6667)`)
    window.setTimeout(() => {
      setConnecting(false)
      setConnected(true)
      pushStatus(`-irc.batepapo.local- *** Looking up your hostname...`)
      pushStatus(`-Message of the Day-`)
      pushStatus(`- Bem-vindo à rede simulada ${server}.`)
      pushStatus(`- Use /join #brasil ou a pasta de favoritos.`)
      pushStatus(`- ${version} conectado como ${nick}`)
      setFavoritesOpen(true)
      sounds.contactOnline()
    }, 700)
  }

  const disconnect = (reason?: string) => {
    setConnected(false)
    setChannels({})
    setQueries({})
    setActive('status')
    pushStatus(`* Disconnected${reason ? ` (${reason})` : ''}`)
  }

  const send = () => {
    const parsed = parseMircInput(draft)
    setDraft('')
    if (parsed.kind === 'text' && !parsed.text) return
    if (!connected && parsed.kind !== 'help') {
      pushStatus('* You are not connected to a server')
      return
    }
    if (parsed.kind === 'text') {
      if (active === 'status') {
        pushStatus(`<${nick}> ${parsed.text}`, 'chat')
        return
      }
      if (channels[active]) {
        setChannels((prev) => ({
          ...prev,
          [active]: { ...prev[active]!, lines: [...prev[active]!.lines, { id: lineId(), kind: 'chat', from: nick, text: parsed.text }] },
        }))
        sounds.messageSend()
        return
      }
      setQueries((prev) => ({
        ...prev,
        [active]: [...(prev[active] ?? []), { id: lineId(), kind: 'chat', from: nick, text: parsed.text }],
      }))
      sounds.messageSend()
      return
    }
    if (parsed.kind === 'join') joinChannel(parsed.channel)
    if (parsed.kind === 'part') partChannel(parsed.channel ?? (channels[active] ? active : ''))
    if (parsed.kind === 'nick' && parsed.nick) {
      const previous = nick
      setNick(parsed.nick)
      pushStatus(`* ${previous} agora é ${parsed.nick}`)
      setChannels((prev) => {
        const next = { ...prev }
        for (const key of Object.keys(next)) {
          const channel = next[key]!
          next[key] = {
            ...channel,
            nicks: channel.nicks.map((item) => (item === previous ? parsed.nick : item)),
            lines: [...channel.lines, { id: lineId(), kind: 'sys', text: `* ${previous} mudou o nick para ${parsed.nick}` }],
          }
        }
        return next
      })
    }
    if (parsed.kind === 'msg' && parsed.target) {
      setQueries((prev) => ({
        ...prev,
        [parsed.target]: [...(prev[parsed.target] ?? []), { id: lineId(), kind: 'chat', from: nick, text: parsed.text || '(mensagem vazia)' }],
      }))
      setActive(parsed.target)
    }
    if (parsed.kind === 'me' && parsed.text) {
      if (channels[active]) {
        setChannels((prev) => ({
          ...prev,
          [active]: { ...prev[active]!, lines: [...prev[active]!.lines, { id: lineId(), kind: 'action', from: nick, text: parsed.text }] },
        }))
      } else pushStatus(`* ${nick} ${parsed.text}`, 'action')
    }
    if (parsed.kind === 'whois') {
      const person = characters.find((item) => item.nick.toLowerCase() === parsed.nick.toLowerCase())
      pushStatus(person ? `* ${person.nick} é ${person.name} · ${person.city} · ${person.status}` : `* ${parsed.nick}: sem informação`)
    }
    if (parsed.kind === 'topic') {
      const channel = channels[active]
      if (!channel) pushStatus('* Nenhum canal ativo')
      else if (!parsed.text) pushStatus(`* Tópico de ${channel.name}: ${channel.topic}`)
      else {
        setChannels((prev) => ({ ...prev, [channel.name]: { ...channel, topic: parsed.text!, lines: [...channel.lines, { id: lineId(), kind: 'notice', text: `${nick} mudou o tópico para: ${parsed.text}` }] } }))
      }
    }
    if (parsed.kind === 'names') {
      const channel = channels[active]
      pushStatus(channel ? `* Nomes em ${channel.name}: ${channel.nicks.join(' ')}` : '* Nenhum canal ativo')
    }
    if (parsed.kind === 'list') setListOpen(true)
    if (parsed.kind === 'help') pushStatus('* Comandos: /join /part /nick /msg /me /whois /topic /names /list /quit')
    if (parsed.kind === 'quit') disconnect(parsed.text)
    if (parsed.kind === 'unknown') pushStatus(`* Unknown command: ${parsed.raw}`)
  }

  const activeLines =
    active === 'status' ? statusLines : channels[active]?.lines ?? queries[active] ?? []
  const activeNicks = channels[active]?.nicks ?? []

  return (
    <div className={`mirc ${compact ? 'compact' : ''}`}>
      <HistoricalBanner appId="mirc" version={`${version} · rede IRC simulada`} />
      <div className="mirc-menu">
        {(
          [
            ['file', 'File'],
            ['view', 'View'],
            ['favorites', 'Favorites'],
            ['tools', 'Tools'],
            ['commands', 'Commands'],
            ['window', 'Window'],
            ['help', 'Help'],
          ] as const
        ).map(([id, label]) => (
          <div key={id} className="mirc-menu-item">
            <button type="button" onClick={() => setMenu(menu === id ? '' : id)}>
              {label}
            </button>
            {menu === id && (
              <div className="mirc-drop">
                {id === 'file' && (
                  <>
                    <button type="button" onClick={() => { setConnectOpen(true); setMenu('') }}>Connect...</button>
                    <button type="button" disabled={!connected} onClick={() => { disconnect(); setMenu('') }}>Disconnect</button>
                  </>
                )}
                {id === 'view' && (
                  <>
                    <button type="button" onClick={() => { setCompact(false); setMenu('') }}>Normal mode</button>
                    <button type="button" onClick={() => { setCompact(true); setMenu('') }}>Compact mode</button>
                  </>
                )}
                {id === 'favorites' &&
                  CHANNEL_SEED.map((item) => (
                    <button key={item.name} type="button" disabled={!connected} onClick={() => { joinChannel(item.name); setMenu('') }}>
                      {item.name}
                    </button>
                  ))}
                {id === 'tools' && (
                  <>
                    <button type="button" disabled={!connected} onClick={() => { setFavoritesOpen(true); setMenu('') }}>Favorites...</button>
                    <button type="button" disabled={!connected} onClick={() => { setListOpen(true); setMenu('') }}>Channels List...</button>
                  </>
                )}
                {id === 'commands' && (
                  <button type="button" onClick={() => { pushStatus('* Commands: /join /part /nick /msg /me /whois /topic /names /list /quit'); setMenu('') }}>
                    Show commands
                  </button>
                )}
                {id === 'window' &&
                  windows.map((idName) => (
                    <button key={idName} type="button" onClick={() => { setActive(idName); setMenu('') }}>
                      {idName === 'status' ? server : idName}
                    </button>
                  ))}
                {id === 'help' && (
                  <button type="button" onClick={() => { pushStatus(`* ${version} · cliente IRC da simulação`); setMenu('') }}>
                    About
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mirc-toolbar">
        <button type="button" title="Connect" onClick={() => (connected ? disconnect() : setConnectOpen(true))}>
          {connected || connecting ? 'Disconnect' : 'Connect'}
        </button>
        <button type="button" disabled={!connected} onClick={() => setFavoritesOpen(true)}>Favorites</button>
        <button type="button" disabled={!connected} onClick={() => setListOpen(true)}>List Channels</button>
        <span className={`mirc-led ${connected ? 'on' : connecting ? 'wait' : ''}`} />
        <strong>{connected ? server : 'Not connected'}</strong>
        <em>{nick}</em>
      </div>
      <div className="mirc-body">
        <aside className="mirc-tree">
          <p className="mirc-tree-label">{server}</p>
          {windows.map((id) => (
            <button key={id} type="button" className={active === id ? 'active' : ''} onClick={() => setActive(id)}>
              {id === 'status' ? 'Status' : id}
            </button>
          ))}
        </aside>
        {!compact && (
          <section className="mirc-main">
            {channels[active] && <header>{channels[active]?.topic}</header>}
            <div className="mirc-log" ref={logRef}>
              {activeLines.map((line) => (
                <p key={line.id} className={`mirc-${line.kind}`}>
                  {line.kind === 'chat' && line.from ? `<${line.from}> ${line.text}` : null}
                  {line.kind === 'action' && line.from ? `* ${line.from} ${line.text}` : null}
                  {line.kind !== 'chat' && line.kind !== 'action' ? line.text : null}
                </p>
              ))}
            </div>
            <form
              className="mirc-input"
              onSubmit={(event) => {
                event.preventDefault()
                send()
              }}
            >
              <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={connected ? 'Mensagem ou /comando' : 'Conecte-se para conversar'} />
              <button type="submit">Send</button>
            </form>
          </section>
        )}
        {activeNicks.length > 0 && !compact && (
          <aside className="mirc-nicks">
            {activeNicks.map((item) => (
              <button
                key={item}
                type="button"
                onDoubleClick={() => {
                  setQueries((prev) => ({ ...prev, [item]: prev[item] ?? [{ id: lineId(), kind: 'sys', text: `Conversa privada com ${item}` }] }))
                  setActive(item)
                }}
              >
                {item === nick ? `@${item}` : item}
              </button>
            ))}
          </aside>
        )}
      </div>
      <div className="mirc-switch">
        {windows.map((id) => (
          <button key={id} type="button" className={active === id ? 'active' : ''} onClick={() => setActive(id)}>
            {id === 'status' ? server : id}
          </button>
        ))}
      </div>

      {connectOpen && (
        <div className="mirc-dialog">
          <strong>mIRC Options</strong>
          <p className="mirc-dialog-cat">Connect</p>
          <label>Nickname<input value={nick} onChange={(event) => setNick(event.target.value)} /></label>
          <label>Alternative<input value={altNick} onChange={(event) => setAltNick(event.target.value)} /></label>
          <label>Full Name<input value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
          <label>Email Address<input value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>
            IRC Server
            <select value={server} onChange={(event) => setServer(event.target.value)}>
              {SERVERS.map((item) => (
                <option key={item.id} value={item.id}>{item.label} ({item.id})</option>
              ))}
            </select>
          </label>
          <div className="mirc-dialog-actions">
            <button type="button" onClick={connect}>Connect</button>
            <button type="button" onClick={() => setConnectOpen(false)}>Cancel</button>
          </div>
        </div>
      )}

      {favoritesOpen && (
        <div className="mirc-dialog wide">
          <strong>mIRC Favorites</strong>
          <p>Select a channel and click Join.</p>
          <div className="mirc-favs">
            <select size={8} value={favoritePick} onChange={(event) => setFavoritePick(event.target.value)} onDoubleClick={() => joinChannel(favoritePick)}>
              {CHANNEL_SEED.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
            <div className="mirc-fav-actions">
              <button type="button" onClick={() => joinChannel(favoritePick)}>Join</button>
              <button type="button" onClick={() => setFavoritesOpen(false)}>Close</button>
            </div>
          </div>
          <p>{CHANNEL_SEED.find((item) => item.name === favoritePick)?.topic}</p>
        </div>
      )}

      {listOpen && (
        <div className="mirc-dialog wide">
          <strong>Channels List</strong>
          <table>
            <thead>
              <tr><th>Channel</th><th>Users</th><th>Topic</th></tr>
            </thead>
            <tbody>
              {CHANNEL_SEED.map((item) => (
                <tr key={item.name} onDoubleClick={() => joinChannel(item.name)}>
                  <td>{item.name}</td>
                  <td>{item.users}</td>
                  <td>{item.topic}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => setListOpen(false)}>Close</button>
        </div>
      )}
    </div>
  )
}
