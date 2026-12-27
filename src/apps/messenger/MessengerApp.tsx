import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { sounds } from '../../shared/audio'
import { launchApp } from '../launch'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useWindows } from '../../os/window-manager/store'
import { useWorld } from '../../world/store'
import type { Character, Presence } from '../../world/types'
import type { AppLaunchContext } from '../types'
import { MenuBar } from '../../os/menus/MenuBar'
import './messenger.css'

const LABELS: Record<Presence, string> = {
  online: 'Online',
  busy: 'Ocupado',
  away: 'Ausente',
  brb: 'Volto logo',
  invisible: 'Invisível',
  offline: 'Offline',
}

const EMOTES = ['😉', '😂', '❤️', '😢', '😎', '👍', '😮', '😜']
const WINKS = ['Coração', 'Estrela', 'Joinha']

function statusTone(status: Presence): string {
  if (status === 'online') return 'on'
  if (status === 'busy') return 'busy'
  if (status === 'away' || status === 'brb') return 'away'
  return 'off'
}

function Person({ status }: { status: Presence }) {
  return (
    <svg className={`msn-person ${statusTone(status)}`} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="4.1" r="2.7" />
      <path d="M2.8 14.2c.5-3.6 2.4-5.3 5.2-5.3s4.7 1.7 5.2 5.3z" />
    </svg>
  )
}

function Silhouette() {
  return (
    <div className="msn-frame msn-silhouette" aria-hidden="true">
      <svg viewBox="0 0 80 80">
        <circle cx="40" cy="28" r="14" />
        <path d="M16 74c2.4-18 12.2-27 24-27s21.6 9 24 27z" />
      </svg>
    </div>
  )
}

function Tool({ title, children, onClick }: { title: string; children: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" className="msn-tool" title={title} onClick={onClick}>
      {children}
    </button>
  )
}

export function MessengerApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const user = useSession((s) => s.user)
  const universe = useWorld((s) => s.universe)
  const sendChat = useWorld((s) => s.sendChat)
  const remember = useWorld((s) => s.remember)
  const resize = useWindows((s) => s.resize)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState<Presence>('online')
  const [pm, setPm] = useState('Oi, td bem?')
  const [typing, setTyping] = useState(false)
  const [nudge, setNudge] = useState(false)
  const [wink, setWink] = useState('')
  const [emotesOpen, setEmotesOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [email, setEmail] = useState(`${user.username || 'voce'}@outlook.local`)
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [savePassword, setSavePassword] = useState(false)
  const [autoLogin, setAutoLogin] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [find, setFind] = useState('')
  const [openOnline, setOpenOnline] = useState(true)
  const [openOffline, setOpenOffline] = useState(true)
  const date = useClock((s) => s.currentDateString())
  const peerId = payload.peerId || ''
  const classic = date < '2005-12-13'

  useEffect(() => {
    const saved = sessionStorage.getItem('itm-elo')
    if (!saved) return
    try {
      const parsed = JSON.parse(saved) as { email: string; signedIn: boolean; password?: string; autoLogin?: boolean }
      setEmail(parsed.email)
      if (parsed.password) {
        setPassword(parsed.password)
        setSavePassword(true)
      }
      if (parsed.autoLogin) setAutoLogin(true)
      if (parsed.signedIn || parsed.autoLogin) setSignedIn(true)
    } catch {
      sessionStorage.removeItem('itm-elo')
    }
  }, [])

  useEffect(() => {
    if (peerId) {
      const peer = universe?.characters.find((item) => item.id === peerId)
      setTitle(peer ? `${peer.nick} - Conversa` : 'MSN')
      const win = useWindows.getState().windows.find((item) => item.id === windowId)
      if (win && (win.width < 500 || win.height < 420)) resize(windowId, { x: win.x, y: win.y, width: 560, height: 470 })
      return
    }
    setTitle(signedIn ? 'MSN' : 'MSN')
    const win = useWindows.getState().windows.find((item) => item.id === windowId)
    if (!win) return
    if (!signedIn && (win.width > 340 || win.height > 500 || win.height < 430)) resize(windowId, { x: win.x, y: win.y, width: 292, height: 468 })
    if (signedIn && win.width > 360) resize(windowId, { x: win.x, y: win.y, width: 268, height: 540 })
  }, [peerId, resize, setTitle, signedIn, universe, windowId])

  const contacts = useMemo(() => {
    if (!universe) return []
    return universe.userFriends
      .map((id) => universe.characters.find((c) => c.id === id))
      .filter((item): item is Character => Boolean(item))
      .filter((item) => !find.trim() || `${item.nick} ${item.personalMessage}`.toLowerCase().includes(find.toLowerCase()))
      .sort((a, b) => a.nick.localeCompare(b.nick))
  }, [find, universe])

  if (!universe) return <div className="msn">Conectando...</div>
  const peer = universe.characters.find((c) => c.id === peerId)
  const log = universe.chats.filter((line) => (line.fromId === peerId && line.toId === user.id) || (line.fromId === user.id && line.toId === peerId))

  const send = (text: string) => {
    if (!peer || !text.trim()) return
    sendChat({ fromId: user.id, toId: peer.id, text: text.trim(), historicalDate: date })
    sounds.messageSend()
    remember(peer.id, `Conversou: ${text.trim()}`)
    if (peer.status === 'offline') {
      sendChat({ fromId: peer.id, toId: user.id, text: 'Mensagem offline: será lida quando o contato entrar.', historicalDate: date })
      return
    }
    setTyping(true)
    window.setTimeout(() => {
      sendChat({
        fromId: peer.id,
        toId: user.id,
        text: peer.personality.includes('Introvertido') ? '...' : 'kkk verdade',
        historicalDate: date,
      })
      setTyping(false)
      sounds.message()
    }, 1100)
  }

  const persist = (nextSignedIn: boolean) => {
    if (!rememberMe && !autoLogin) {
      sessionStorage.removeItem('itm-elo')
      return
    }
    sessionStorage.setItem('itm-elo', JSON.stringify({
      email,
      signedIn: nextSignedIn,
      password: savePassword || autoLogin ? password : '',
      autoLogin,
    }))
  }

  const signIn = (event?: FormEvent) => {
    event?.preventDefault()
    if (!email.trim() || !password.trim()) {
      setLoginError('Digite o e-mail e a senha.')
      return
    }
    setLoginError('')
    setSignedIn(true)
    sounds.contactOnline()
    persist(true)
    const win = useWindows.getState().windows.find((item) => item.id === windowId)
    if (win) resize(windowId, { x: win.x, y: win.y, width: 268, height: 540 })
  }

  if (peer) {
    return (
      <div className={`msn-chat ${nudge ? 'nudged' : ''} ${classic ? 'classic' : ''}`}>
        <MenuBar
          menus={[
            { label: 'Arquivo', items: [{ label: 'Fechar', onClick: () => useWindows.getState().close(windowId) }] },
            { label: 'Editar', items: [{ label: 'Limpar conversa', onClick: () => setDraft('') }] },
            { label: 'Ações', items: [
              { label: 'Enviar um wink', onClick: () => { sendChat({ fromId: user.id, toId: peer.id, text: `*enviou um wink: ${WINKS[0]}*`, historicalDate: date }); setWink(WINKS[0] ?? 'Coração') } },
              { label: 'Enviar um zumbido', onClick: () => { sendChat({ fromId: user.id, toId: peer.id, text: '*enviou um zumbido*', historicalDate: date }); setNudge(true); sounds.nudge() } },
            ] },
            { label: 'Ferramentas', items: [{ label: 'Abrir o correio', onClick: () => launchApp('outlook') }] },
            { label: 'Ajuda', items: [{ label: 'Sobre o MSN', onClick: () => window.alert('MSN da simulação. As conversas ficam neste computador.') }] },
          ]}
        />
        <div className="msn-to">
          Para: <strong>{peer.nick}</strong> <span>&lt;{peer.nick.toLowerCase().replace(/\s+/g, '.')}@outlook.local&gt;</span>
        </div>
        <p className="msn-invite">
          {peer.status === 'offline'
            ? `${peer.nick} não está online. A mensagem fica guardada até o contato entrar.`
            : `${peer.nick} diz: ${peer.personalMessage || 'Sem mensagem pessoal'}`}
        </p>
        <div className="msn-chat-body">
          <div className="msn-log">
            {log.map((line) => (
              <p key={line.id}>
                <strong>{line.fromId === user.id ? user.nickname || user.name : peer.nick} diz:</strong> {line.text}
              </p>
            ))}
            {typing && <p className="msn-typing">{peer.nick} está digitando...</p>}
            {wink && <div className="msn-wink">Wink: {wink}</div>}
          </div>
          <aside className="msn-dps">
            <div className="msn-frame">
              <img src={peer.avatar} alt="" />
            </div>
            <div className="msn-frame">
              <img src={user.avatar} alt="" />
            </div>
          </aside>
        </div>
        <div className="msn-toolbar">
          <Tool title="Fonte" onClick={() => {
            const size = window.prompt('Tamanho da fonte da conversa', '12')
            if (!size) return
            const log = document.querySelector('.msn-log') as HTMLElement | null
            if (log) log.style.fontSize = `${Math.max(10, Math.min(20, Number(size) || 12))}px`
          }}>A</Tool>
          <Tool title="Emoticons" onClick={() => setEmotesOpen((value) => !value)}>Emoticons</Tool>
          <Tool title="Wink" onClick={() => {
            sendChat({ fromId: user.id, toId: peer.id, text: `*enviou um wink: ${WINKS[0]}*`, historicalDate: date })
            setWink(WINKS[0] ?? 'Coração')
            window.setTimeout(() => setWink(''), 1800)
          }}>Wink</Tool>
          <Tool title="Zumbido" onClick={() => {
            sendChat({ fromId: user.id, toId: peer.id, text: '*enviou um zumbido*', historicalDate: date })
            setNudge(true)
            sounds.nudge()
            window.setTimeout(() => setNudge(false), 700)
            if (peer.status !== 'offline') {
              window.setTimeout(() => {
                sendChat({ fromId: peer.id, toId: user.id, text: 'ei, para com o zumbido!', historicalDate: date })
              }, 800)
            }
          }}>Zumbido</Tool>
          <Tool title="Voz" onClick={() => window.alert('A chamada de voz não está disponível nesta simulação. Use o texto da conversa.')}>Voz</Tool>
          {emotesOpen && EMOTES.map((emote) => (
            <button key={emote} type="button" className="msn-emote" onClick={() => { send(emote); setEmotesOpen(false) }}>{emote}</button>
          ))}
        </div>
        <div className="msn-compose">
          <textarea
            aria-label="Mensagem"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(draft)
                setDraft('')
              }
            }}
          />
          <button
            type="button"
            className="msn-send"
            onClick={() => {
              send(draft)
              setDraft('')
            }}
          >
            Enviar
          </button>
        </div>
      </div>
    )
  }

  if (!signedIn) {
    return (
      <form className={`msn-login ${classic ? 'classic' : ''}`} onSubmit={signIn}>
        <div className="msn-login-help">Ajuda ▾</div>
        <Silhouette />
        <label>
          Endereço de email:
          <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
        </label>
        <label>
          Senha:
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
        </label>
        <label>
          Entrar como:
          <select value={status} onChange={(event) => setStatus(event.target.value as Presence)}>
            {Object.entries(LABELS).filter(([id]) => id !== 'offline').map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="msn-check">
          <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
          Lembrar-me
        </label>
        <label className="msn-check">
          <input type="checkbox" checked={savePassword} onChange={(event) => setSavePassword(event.target.checked)} />
          Lembrar minha senha
        </label>
        <label className="msn-check">
          <input type="checkbox" checked={autoLogin} onChange={(event) => setAutoLogin(event.target.checked)} />
          Entrar automaticamente
        </label>
        {loginError && <p className="msn-error">{loginError}</p>}
        <button type="submit" className="msn-enter">Entrar</button>
        <p className="msn-login-foot">Qualquer senha da simulação entra.</p>
      </form>
    )
  }

  const online = contacts.filter((item) => item.status !== 'offline' && item.status !== 'invisible')
  const offline = contacts.filter((item) => item.status === 'offline' || item.status === 'invisible')

  const openChat = (contact: Character) => {
    launchApp('messenger', { peerId: contact.id })
  }

  return (
    <div className={`msn ${classic ? 'classic' : ''}`}>
      <MenuBar
        menus={[
          { label: 'Arquivo', items: [{ label: 'Sair', onClick: () => { setSignedIn(false); persist(false) } }, { label: 'Fechar', onClick: () => useWindows.getState().close(windowId) }] },
          { label: 'Contatos', items: [{ label: 'Localizar um contato', onClick: () => (document.querySelector('.msn-find input') as HTMLInputElement | null)?.focus() }] },
          { label: 'Ações', items: [{ label: 'Enviar uma mensagem instantânea', onClick: () => { const first = contacts.find((item) => item.status !== 'offline'); if (first) openChat(first) } }] },
          { label: 'Ferramentas', items: [{ label: 'Abrir o correio', onClick: () => launchApp('outlook') }] },
          { label: 'Ajuda', items: [{ label: 'Sobre o MSN', onClick: () => window.alert('Lista de contatos do MSN da simulação.') }] },
        ]}
      />
      <div className="msn-me">
        <div className="msn-frame">
          <img src={user.avatar} alt="" />
        </div>
        <div>
          <strong>{user.nickname || user.name}</strong>
          <label>
            <Person status={status} />
            <select value={status} onChange={(e) => setStatus(e.target.value as Presence)}>
              {Object.entries(LABELS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
          <input value={pm} onChange={(e) => setPm(e.target.value)} placeholder="<Digite uma mensagem pessoal>" />
        </div>
      </div>
      <div className="msn-actions">
        <Tool title="Correio" onClick={() => launchApp('outlook')}><img src="/icons/xp/mail.png" width={16} height={16} alt="" /> Correio</Tool>
        <Tool title="Webcam" onClick={() => window.alert('A webcam não está disponível nesta simulação.')}>Webcam</Tool>
        <Tool title="Jogos" onClick={() => launchApp('minesweeper')}><img src="/icons/xp/minesweeper.png" width={16} height={16} alt="" /> Jogos</Tool>
        <Tool title="Telefone" onClick={() => window.alert('A chamada telefônica não está disponível nesta simulação.')}>Telefone</Tool>
      </div>
      <div className="msn-find">
        <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Localizar um contato..." />
      </div>
      <div className="msn-list">
        <button type="button" className="msn-group" onClick={() => setOpenOnline((value) => !value)}>
          {openOnline ? '▼' : '▶'} Online ({online.length})
        </button>
        {openOnline && online.map((contact) => (
          <button
            key={contact.id}
            type="button"
            className="msn-row"
            onDoubleClick={() => openChat(contact)}
            onClick={() => openChat(contact)}
          >
            <Person status={contact.status} />
            <span>
              {contact.nick}
              {contact.personalMessage ? <em> - {contact.personalMessage}</em> : null}
            </span>
          </button>
        ))}
        <button type="button" className="msn-group" onClick={() => setOpenOffline((value) => !value)}>
          {openOffline ? '▼' : '▶'} Offline ({offline.length})
        </button>
        {openOffline && offline.map((contact) => (
          <button
            key={contact.id}
            type="button"
            className="msn-row offline"
            onDoubleClick={() => openChat(contact)}
            onClick={() => openChat(contact)}
          >
            <Person status={contact.status} />
            <span>
              {contact.nick}
              {contact.personalMessage ? <em> - {contact.personalMessage}</em> : null}
            </span>
          </button>
        ))}
      </div>
      <div className="msn-foot">
        <img src="/icons/xp/messenger.png" alt="" width={18} height={18} />
        <span>MSN</span>
      </div>
      <div className="msn-web">
        <input
          placeholder="Buscar na Internet"
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            const query = event.currentTarget.value.trim()
            if (query) launchApp('browser', { url: `https://www.google.com/search?q=${encodeURIComponent(query)}` })
          }}
        />
      </div>
    </div>
  )
}
