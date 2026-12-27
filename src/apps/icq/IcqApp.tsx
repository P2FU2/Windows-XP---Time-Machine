import { useEffect, useMemo, useState } from 'react'
import { sounds } from '../../shared/audio'
import { launchApp } from '../launch'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useWindows } from '../../os/window-manager/store'
import { useWorld } from '../../world/store'
import type { Character, Presence } from '../../world/types'
import type { AppLaunchContext } from '../types'

const STATUS: { id: Presence; label: string }[] = [
  { id: 'online', label: 'Available' },
  { id: 'away', label: 'Away' },
  { id: 'busy', label: 'Occupied' },
  { id: 'brb', label: 'N/A' },
  { id: 'invisible', label: 'Invisible' },
  { id: 'offline', label: 'Offline' },
]

function icqNumber(seed: string): string {
  let hash = 0
  for (const char of seed) hash = (hash * 33 + char.charCodeAt(0)) >>> 0
  return String(200000000 + (hash % 700000000))
}

function Flower({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="6" r="3.2" fill="#3dcc4a" />
      <circle cx="17.5" cy="10" r="3.2" fill="#34b843" />
      <circle cx="16" cy="16.5" r="3.2" fill="#2ea33c" />
      <circle cx="8" cy="16.5" r="3.2" fill="#34b843" />
      <circle cx="6.5" cy="10" r="3.2" fill="#3dcc4a" />
      <circle cx="12" cy="12" r="3.3" fill="#f4d35e" />
    </svg>
  )
}

export function IcqApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const user = useSession((s) => s.user)
  const universe = useWorld((s) => s.universe)
  const sendChat = useWorld((s) => s.sendChat)
  const remember = useWorld((s) => s.remember)
  const resize = useWindows((s) => s.resize)
  const date = useClock((s) => s.currentDateString())
  const peerId = payload.peerId || ''
  const defaultUin = icqNumber(user.id)
  const [uin, setUin] = useState(defaultUin)
  const [password, setPassword] = useState('')
  const [savePassword, setSavePassword] = useState(true)
  const [autoLogin, setAutoLogin] = useState(false)
  const [guest, setGuest] = useState(false)
  const [connected, setConnected] = useState(false)
  const [status, setStatus] = useState<Presence>('online')
  const [statusOpen, setStatusOpen] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const saved = sessionStorage.getItem('itm-icq')
    if (!saved) return
    try {
      const parsed = JSON.parse(saved) as { uin: string; autoLogin: boolean; password?: string }
      setUin(parsed.uin)
      setAutoLogin(parsed.autoLogin)
      if (parsed.password) setPassword(parsed.password)
      if (parsed.autoLogin && !peerId) setConnected(true)
    } catch {
      sessionStorage.removeItem('itm-icq')
    }
  }, [peerId])

  useEffect(() => {
    if (peerId) {
      const peer = universe?.characters.find((item) => item.id === peerId)
      setTitle(`ICQ — ${peer?.nick ?? peerId}`)
    } else if (connected) setTitle(`ICQ — ${uin}`)
    else setTitle('Login')
  }, [connected, peerId, setTitle, uin, universe])

  const contacts = useMemo(() => {
    if (!universe) return []
    return universe.userFriends
      .map((id) => universe.characters.find((item) => item.id === id))
      .filter((item): item is Character => Boolean(item))
      .sort((a, b) => a.nick.localeCompare(b.nick))
  }, [universe])

  const connect = () => {
    if (!uin.trim()) {
      setError('Enter your ICQ# or Email.')
      return
    }
    if (!guest && !password.trim() && !autoLogin) {
      setError('Enter your password.')
      return
    }
    setError('')
    setConnected(true)
    sounds.icq()
    sessionStorage.setItem('itm-icq', JSON.stringify({ uin, autoLogin, password: savePassword ? password : '' }))
    const win = useWindows.getState().windows.find((item) => item.id === windowId)
    if (win) resize(windowId, { x: win.x, y: win.y, width: 240, height: 480 })
  }

  if (!universe) return <div className="icq">Connecting...</div>

  const peer = universe.characters.find((item) => item.id === peerId)
  if (peer) {
    const log = universe.chats.filter(
      (line) => (line.fromId === peerId && line.toId === user.id) || (line.fromId === user.id && line.toId === peerId),
    )
    const send = () => {
      if (!draft.trim()) return
      sendChat({ fromId: user.id, toId: peer.id, text: draft.trim(), historicalDate: date })
      remember(peer.id, `ICQ: ${draft.trim()}`)
      setDraft('')
      if (peer.status !== 'offline') {
        window.setTimeout(() => {
          sendChat({ fromId: peer.id, toId: user.id, text: 'ok, te respondo pelo ICQ', historicalDate: date })
          sounds.icq()
        }, 900)
      }
    }
    return (
      <div className="icq-chat">
        <header>
          <Flower size={16} />
          <strong>{peer.nick}</strong>
          <span>{peer.status}</span>
        </header>
        <div className="icq-log">
          {log.map((line) => (
            <p key={line.id}>
              <strong>{line.fromId === user.id ? user.nickname || user.name : peer.nick}:</strong> {line.text}
            </p>
          ))}
        </div>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              send()
            }
          }}
        />
        <button type="button" onClick={send}>
          Send
        </button>
      </div>
    )
  }

  if (connected) {
    const online = contacts.filter((item) => item.status !== 'offline' && item.status !== 'invisible')
    const offline = contacts.filter((item) => item.status === 'offline' || item.status === 'invisible')
    return (
      <div className="icq-list">
        <header>
          <Flower />
          <div>
            <strong>{user.nickname || user.name}</strong>
            <small>
              {uin} · {STATUS.find((item) => item.id === status)?.label}
            </small>
          </div>
        </header>
        <p className="icq-group">Online ({online.length})</p>
        {online.map((contact) => (
          <button key={contact.id} type="button" onDoubleClick={() => launchApp('icq', { peerId: contact.id })} onClick={() => launchApp('icq', { peerId: contact.id })}>
            <Flower size={14} />
            {contact.nick}
          </button>
        ))}
        <p className="icq-group">Offline ({offline.length})</p>
        {offline.map((contact) => (
          <button key={contact.id} type="button" className="offline" onClick={() => launchApp('icq', { peerId: contact.id })}>
            <Flower size={14} />
            {contact.nick}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="icq-login">
      <div className="icq-brand">
        <Flower size={28} />
        <strong>
          icq <em>5.1</em>
        </strong>
      </div>
      <h2>Login</h2>
      <label>
        ICQ#/Email:
        <span className="icq-uin">
          <input value={uin} onChange={(event) => setUin(event.target.value)} />
        </span>
      </label>
      <label>
        Password :
        <span className="icq-pass">
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <button type="button" className="icq-clear" onClick={() => setPassword('')} aria-label="Clear password">
            ×
          </button>
        </span>
      </label>
      <div className="icq-check field-row">
        <input id="icq-save-password" type="checkbox" checked={savePassword} onChange={(event) => setSavePassword(event.target.checked)} />
        <label htmlFor="icq-save-password">Save password</label>
      </div>
      <div className="icq-check icq-auto field-row">
        <input id="icq-auto-login" type="checkbox" checked={autoLogin} onChange={(event) => setAutoLogin(event.target.checked)} />
        <label htmlFor="icq-auto-login">Auto login</label>
      </div>
      <div className="icq-check field-row">
        <input id="icq-guest" type="checkbox" checked={guest} onChange={(event) => setGuest(event.target.checked)} />
        <label htmlFor="icq-guest">I am a <b>Guest</b> on this computer</label>
      </div>
      <div className="icq-actions">
        <button type="button" onClick={() => setSetupOpen((value) => !value)}>
          Setup
        </button>
        <div className="icq-connect">
          <button type="button" className="icq-go" onClick={connect}>
            Connect As
          </button>
          <button type="button" className="icq-status" onClick={() => setStatusOpen((value) => !value)} aria-label="Status">
            <Flower size={16} />
          </button>
        </div>
      </div>
      {statusOpen && (
        <div className="icq-status-menu">
          {STATUS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setStatus(item.id)
                setStatusOpen(false)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      {setupOpen && <p className="icq-setup">Servidor local da simulação. Nenhuma conta real é consultada.</p>}
      {error && <p className="icq-error">{error}</p>}
      <hr />
      <p className="icq-new">New to ICQ?</p>
      <button
        type="button"
        className="icq-get"
        onClick={() => {
          const next = icqNumber(`${user.id}-${Date.now()}`)
          setUin(next)
          setError('')
        }}
      >
        Get an ICQ Number
      </button>
    </div>
  )
}
