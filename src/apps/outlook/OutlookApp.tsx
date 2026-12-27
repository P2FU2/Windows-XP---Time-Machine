import { useEffect, useMemo, useRef, useState } from 'react'
import { MenuBar } from '../../os/menus/MenuBar'
import { useClock } from '../../os/clock/store'
import { useNotify } from '../../os/notifications/store'
import { useSession } from '../../os/session/store'
import { useWorld } from '../../world/store'
import type { Community, CommunityTopic, MailItem } from '../../world/types'
import { sounds } from '../../shared/audio'
import { launchApp } from '../launch'
import {
  MAIL_PRESETS,
  applyPreset,
  emptyAccount,
  loadAccounts,
  loadNews,
  loadOptions,
  saveAccounts,
  saveNews,
  saveOptions,
  type MailAccount,
  type NewsAccount,
  type OutlookOptions,
} from './accounts'
import { fetchAccount, sendAccount, testAccount } from './mailApi'
import { hideClippy, summonClippy } from '../../os/clippy/store'

type OeFolder = 'home' | 'inbox' | 'outbox' | 'sent' | 'trash' | 'drafts'
type OeView = 'home' | 'folder' | 'compose' | 'address' | 'find' | 'news' | 'people'
type AccountTab = 'general' | 'servers' | 'connection' | 'security' | 'advanced'
type OptionsTab = 'general' | 'signatures'

const FOLDERS: { id: OeFolder; label: string; icon: string; mail?: MailItem['folder'] }[] = [
  { id: 'inbox', label: 'Caixa de entrada', icon: '/icons/xp/oe-inbox.png', mail: 'inbox' },
  { id: 'outbox', label: 'Caixa de saída', icon: '/icons/xp/oe-outbox.png' },
  { id: 'sent', label: 'Itens enviados', icon: '/icons/xp/oe-sent.png', mail: 'sent' },
  { id: 'trash', label: 'Itens excluídos', icon: '/icons/xp/recycle.png', mail: 'trash' },
  { id: 'drafts', label: 'Rascunhos', icon: '/icons/xp/notepad.png', mail: 'drafts' },
]

const TIPS = [
  'Crie assinaturas para personalizar suas mensagens. Clique no menu Ferramentas e, em seguida, em Opções e selecione a guia Assinaturas.',
  'Para inserir uma assinatura em uma nova mensagem, clique no menu Inserir na nova mensagem e, em seguida, clique em Assinatura.',
  'Se você criou várias assinaturas, selecione a assinatura específica desejada na lista.',
  'Você pode configurar uma conta nova em Ferramentas > Contas e receber e-mails de provedores atuais.',
  'Use Localizar para achar uma mensagem pelo remetente ou pelo assunto.',
  'A Caixa de saída guarda as mensagens até você clicar em Enviar/Receber.',
]

function ToolButton({ icon, label, onClick, disabled }: { icon: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}>
      <img src={icon} width={32} height={32} alt="" draggable={false} />
      {label}
    </button>
  )
}

function HomeLink({ icon, children, onClick }: { icon?: string; children: string; onClick: () => void }) {
  return (
    <button type="button" className="oe-link" onClick={onClick}>
      {icon ? <img src={icon} width={16} height={16} alt="" draggable={false} /> : null}
      {children}
    </button>
  )
}

export function OutlookApp() {
  const user = useSession((s) => s.user)
  const universe = useWorld((s) => s.universe)
  const world = useWorld()
  const notify = useNotify()
  const date = useClock((s) => s.currentDateString())
  const [options, setOptions] = useState<OutlookOptions>(() => loadOptions())
  const [accounts, setAccounts] = useState<MailAccount[]>(() => loadAccounts(user.username, user.nickname || user.name))
  const [news, setNews] = useState<NewsAccount | null>(() => loadNews())
  const [folder, setFolder] = useState<OeFolder>(options.startInInbox ? 'inbox' : 'home')
  const [view, setView] = useState<OeView>(options.startInInbox ? 'folder' : 'home')
  const [composeOpen, setComposeOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [peopleQuery, setPeopleQuery] = useState('')
  const [to, setTo] = useState('')
  const [cc, setCc] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [tip, setTip] = useState(0)
  const [status, setStatus] = useState('Trabalhando on-line')
  const [tipOpen, setTipOpen] = useState(true)
  const [foldersOpen, setFoldersOpen] = useState(true)
  const [contactsOpen, setContactsOpen] = useState(true)
  const [localOpen, setLocalOpen] = useState(true)
  const [identOpen, setIdentOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [recvOpen, setRecvOpen] = useState(false)
  const [accountsOpen, setAccountsOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [optionsTab, setOptionsTab] = useState<OptionsTab>('general')
  const [newsOpen, setNewsOpen] = useState(false)
  const [newsDraft, setNewsDraft] = useState<NewsAccount>({ name: '', server: 'news.local' })
  const [newsGroup, setNewsGroup] = useState<string | null>(null)
  const [newsTopic, setNewsTopic] = useState<CommunityTopic | null>(null)
  const [editing, setEditing] = useState<MailAccount | null>(null)
  const [accountTab, setAccountTab] = useState<AccountTab>('general')
  const [presetId, setPresetId] = useState('gmail')
  const [outbox, setOutbox] = useState<MailItem[]>([])
  const editor = useRef<HTMLDivElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const activeAccount = accounts.find((item) => item.id === options.activeAccountId) ?? accounts.find((item) => item.include) ?? accounts[0]

  const unread = universe?.mails.filter((item) => item.folder === 'inbox' && !item.read).length ?? 0
  const currentFolder = FOLDERS.find((item) => item.id === folder)
  const items = useMemo(() => {
    if (!universe) return []
    if (view === 'find') {
      const hay = query.toLowerCase()
      if (!hay.trim()) return universe.mails
      return universe.mails.filter((item) => `${item.from} ${item.subject} ${item.body}`.toLowerCase().includes(hay))
    }
    if (folder === 'outbox') return outbox
    const mailFolder = currentFolder?.mail
    return mailFolder ? universe.mails.filter((item) => item.folder === mailFolder) : []
  }, [universe, currentFolder, query, view, folder, outbox])
  const current = folder === 'outbox' ? outbox.find((item) => item.id === selected) : universe?.mails.find((item) => item.id === selected)
  const contacts = universe?.characters.filter((item) => universe.userFriends.includes(item.id)).slice(0, 16) ?? []
  const people = useMemo(() => {
    if (!universe) return []
    const hay = peopleQuery.trim().toLowerCase()
    const list = universe.characters
    if (!hay) return list.slice(0, 40)
    return list.filter((item) => `${item.nick} ${item.name} ${item.city}`.toLowerCase().includes(hay)).slice(0, 40)
  }, [universe, peopleQuery])
  const groups = universe?.communities ?? []
  const currentGroup: Community | undefined = groups.find((item) => item.id === newsGroup)

  useEffect(() => {
    saveAccounts(accounts)
  }, [accounts])

  useEffect(() => {
    saveOptions(options)
  }, [options])

  useEffect(() => {
    saveNews(news)
  }, [news])

  useEffect(() => {
    if (!options.checkOnStart) return
    const timer = window.setTimeout(() => {
      void sendRecv()
    }, 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!universe) return <div className="oe">Abrindo o Outlook Express...</div>

  const openFolder = (id: OeFolder) => {
    setFolder(id)
    setSelected(null)
    setView(id === 'home' ? 'home' : 'folder')
    setIdentOpen(false)
    setCreateOpen(false)
    setRecvOpen(false)
  }

  const persistAccounts = (next: MailAccount[]) => {
    setAccounts(next)
    saveAccounts(next)
  }

  const sendRecv = async (mode: 'both' | 'send' | 'receive' = 'both') => {
    setStatus('Verificando se há mensagens novas...')
    setRecvOpen(false)
    try {
      if (mode !== 'receive') {
        for (const message of outbox) {
          const account = accounts.find((item) => item.include && item.protocol !== 'local') ?? activeAccount
          if (account && account.protocol !== 'local') await sendAccount(account, message.to, message.subject, message.body)
          world.sendMail({ ...message, folder: 'sent' })
          const localTargets = accounts.filter((item) => item.protocol === 'local' && item.include)
          if (localTargets.some((item) => message.to.toLowerCase().includes(item.email.toLowerCase()))) {
            world.sendMail({
              id: `local-${message.id}`,
              folder: 'inbox',
              from: message.from,
              to: message.to,
              subject: message.subject,
              body: message.body,
              read: false,
              historicalDate: date,
              kind: 'fictional',
            })
          }
        }
        if (outbox.length > 0) setOutbox([])
      }
      let fetched = 0
      if (mode !== 'send') {
        const known = useWorld.getState().universe?.mails ?? []
        for (const account of accounts.filter((item) => item.include && item.protocol !== 'local')) {
          const result = await fetchAccount(account)
          for (const message of result.messages) {
            const id = `imap-${account.id}-${message.uid}`
            if (known.some((item) => item.id === id)) continue
            world.sendMail({
              id,
              folder: 'inbox',
              from: message.from || account.email,
              to: message.to || account.email,
              subject: message.subject,
              body: message.body,
              read: false,
              historicalDate: message.date || date,
              kind: 'fictional',
            })
            fetched += 1
          }
        }
      }
      setStatus(status.startsWith('Trabalhando offline') ? 'Trabalhando offline' : 'Trabalhando on-line')
      void world.persist()
      if (options.playSound && (fetched > 0 || unread > 0)) sounds.newMail()
      notify.push('Outlook Express', fetched > 0 ? `${fetched} mensagem(ns) nova(s).` : unread > 0 ? `${unread} não lida(s) na Caixa de entrada.` : 'Nenhuma mensagem nova.')
    } catch (error) {
      setStatus('Falha ao enviar/receber')
      notify.push('Outlook Express', error instanceof Error ? error.message : 'Não foi possível conectar a conta.')
    }
  }

  const withSignature = (text: string) => {
    const signature = options.signature.trim()
    if (!signature) return text
    if (text.includes(signature)) return text
    return text ? `${text}\n\n${signature}` : signature
  }

  const openCompose = (next?: { to?: string; subject?: string; body?: string; signature?: boolean }) => {
    const initial = next?.signature === false ? (next?.body ?? '') : withSignature(next?.body ?? '')
    setTo(next?.to ?? '')
    setCc('')
    setSubject(next?.subject ?? '')
    setBody(initial)
    setComposeOpen(true)
    setCreateOpen(false)
    window.setTimeout(() => {
      if (editor.current) editor.current.innerHTML = initial.replace(/\n/g, '<br>')
    }, 0)
  }

  const insertSignature = () => {
    const signature = options.signature.trim()
    if (!signature) {
      setOptionsOpen(true)
      setOptionsTab('signatures')
      notify.push('Outlook Express', 'Crie uma assinatura em Ferramentas > Opções > Assinaturas.')
      return
    }
    if (editor.current) {
      editor.current.innerHTML = `${editor.current.innerHTML}<br><br>${signature.replace(/\n/g, '<br>')}`
    }
    setBody((currentBody) => withSignature(currentBody))
  }

  const composeBody = () => editor.current?.innerText ?? body

  const sendMail = async (target: 'outbox' | 'drafts') => {
    const text = composeBody()
    const from = activeAccount?.email || `${user.username}@outlook.local`
    if (target === 'drafts') {
      world.sendMail({
        folder: 'drafts',
        from,
        to,
        subject,
        body: text,
        read: true,
        historicalDate: date,
        kind: 'fictional',
      })
      setComposeOpen(false)
      setView('folder')
      setFolder('drafts')
      return
    }
    const queued: MailItem = {
      id: `out-${Date.now()}`,
      folder: 'sent',
      from,
      to: cc ? `${to}, ${cc}` : to,
      subject,
      body: text,
      read: true,
      historicalDate: date,
      kind: 'fictional',
    }
    setOutbox((currentOut) => [queued, ...currentOut])
    sounds.messageSend()
    setComposeOpen(false)
    setView('folder')
    setFolder('outbox')
    setStatus('Mensagem na Caixa de saída. Clique em Enviar/Receber.')
  }

  const saveEditedAccount = async () => {
    if (!editing) return
    const nextAccount = {
      ...editing,
      name: editing.name || editing.email || 'Conta de e-mail',
      username: editing.username || editing.email,
    }
    if (nextAccount.protocol !== 'local') {
      try {
        setStatus('Testando a conta...')
        await testAccount(nextAccount)
      } catch (error) {
        notify.push('Outlook Express', error instanceof Error ? error.message : 'A conta não conectou.')
        setStatus('Trabalhando on-line')
        return
      }
    }
    const exists = accounts.some((item) => item.id === nextAccount.id)
    persistAccounts(exists ? accounts.map((item) => (item.id === nextAccount.id ? nextAccount : item)) : [...accounts, nextAccount])
    setEditing(null)
    setStatus('Trabalhando on-line')
  }

  const openNewsSetup = () => {
    setNewsDraft(news ?? { name: `${user.nickname || user.username} notícias`, server: 'news.local' })
    setNewsOpen(true)
  }

  const saveNewsAccount = () => {
    const next = {
      name: newsDraft.name.trim() || 'Grupos de notícias',
      server: newsDraft.server.trim() || 'news.local',
    }
    setNews(next)
    setNewsOpen(false)
    setView('news')
    setNewsGroup(null)
    setNewsTopic(null)
    notify.push('Outlook Express', `Conta de notícias ${next.name} pronta em ${next.server}.`)
  }

  const showFolders = foldersOpen || contactsOpen

  return (
    <div className="oe">
      <input
        ref={importInput}
        type="file"
        accept=".eml,.txt,.msg"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          void file.text().then((text) => {
            const importedSubject = /(?:^|\n)Subject:\s*(.+)/i.exec(text)?.[1]?.trim() || file.name
            const from = /(?:^|\n)From:\s*(.+)/i.exec(text)?.[1]?.trim() || 'importado@local'
            const importedBody = text.replace(/^[\s\S]*?\n\n/, '') || text
            world.sendMail({
              folder: 'inbox',
              from,
              to: `${user.username}@outlook.local`,
              subject: importedSubject,
              body: importedBody,
              read: false,
              historicalDate: date,
              kind: 'historical',
            })
            void world.persist()
            notify.push('Outlook Express', `Mensagem importada: ${importedSubject}`)
            openFolder('inbox')
          }).catch(() => notify.push('Outlook Express', 'Não foi possível ler o arquivo.'))
        }}
      />
      <MenuBar
        menus={[
          {
            label: 'Arquivo',
            items: [
              { label: 'Nova mensagem', onClick: () => openCompose() },
              { label: 'Trabalhar offline', onClick: () => setStatus('Trabalhando offline') },
              { label: 'Trabalhar on-line', onClick: () => setStatus('Trabalhando on-line') },
              { separator: true, label: '' },
              { label: 'Importar...', onClick: () => importInput.current?.click() },
              { label: 'Identidades...', onClick: () => setAccountsOpen(true) },
            ],
          },
          {
            label: 'Editar',
            items: [
              { label: 'Localizar mensagem', onClick: () => setView('find') },
              { label: 'Localizar pessoas', onClick: () => setView('people') },
            ],
          },
          {
            label: 'Exibir',
            items: [
              { label: 'Outlook Express', onClick: () => openFolder('home') },
              { label: 'Caixa de entrada', onClick: () => openFolder('inbox') },
              { separator: true, label: '' },
              { label: foldersOpen ? 'Ocultar pastas' : 'Mostrar pastas', onClick: () => setFoldersOpen((value) => !value) },
              { label: contactsOpen ? 'Ocultar contatos' : 'Mostrar contatos', onClick: () => setContactsOpen((value) => !value) },
              { label: tipOpen ? 'Ocultar dica do dia' : 'Dica do dia', onClick: () => setTipOpen((value) => !value) },
            ],
          },
          {
            label: 'Ferramentas',
            items: [
              { label: 'Enviar e receber', onClick: () => void sendRecv() },
              { label: 'Catálogo de endereços', onClick: () => setView('address') },
              { label: 'Grupos de notícias...', onClick: () => (news ? setView('news') : openNewsSetup()) },
              { separator: true, label: '' },
              { label: 'Contas...', onClick: () => setAccountsOpen(true) },
              { label: 'Opções...', onClick: () => { setOptionsTab('general'); setOptionsOpen(true) } },
            ],
          },
          {
            label: 'Mensagem',
            items: [
              { label: 'Nova mensagem', onClick: () => openCompose() },
              {
                label: 'Responder ao remetente',
                disabled: !current,
                onClick: () => current && openCompose({ to: current.from, subject: `Re: ${current.subject}` }),
              },
            ],
          },
          {
            label: 'Ajuda',
            items: [
              { label: 'Mostrar o Assistente do Office', onClick: () => summonClippy() },
              { label: 'Ocultar o Assistente do Office', onClick: () => hideClippy() },
              { label: 'Dica do dia', onClick: () => { setTipOpen(true); setTip((value) => (value + 1) % TIPS.length) } },
            ],
          },
        ]}
      />

      <div className="oe-toolbar">
        <div className="oe-split">
          <ToolButton icon="/icons/xp/oe-create.png" label="Criar e-mail" onClick={() => openCompose()} />
          <button type="button" className="oe-caret" aria-label="Mais opções de nova mensagem" onClick={() => { setCreateOpen((value) => !value); setRecvOpen(false) }}>▾</button>
          {createOpen && (
            <div className="oe-drop">
              <button type="button" onClick={() => openCompose()}>Nova mensagem</button>
              <button type="button" onClick={() => openCompose({ signature: true })}>Mensagem com assinatura</button>
            </div>
          )}
        </div>
        {view === 'folder' || view === 'find' ? (
          <>
            <ToolButton icon="/icons/xp/oe-reply.png" label="Responder" disabled={!current} onClick={() => current && openCompose({ to: current.from, subject: `Re: ${current.subject}` })} />
            <ToolButton icon="/icons/xp/oe-reply-all.png" label="Responder a todos" disabled={!current} onClick={() => current && openCompose({ to: `${current.from}, ${current.to}`, subject: `Re: ${current.subject}` })} />
            <ToolButton icon="/icons/xp/oe-forward.png" label="Encaminhar" disabled={!current} onClick={() => current && openCompose({ subject: `Enc: ${current.subject}`, body: current.body })} />
            <ToolButton icon="/icons/xp/oe-print.png" label="Imprimir" onClick={() => window.print()} />
            <ToolButton icon="/icons/xp/oe-delete.png" label="Excluir" disabled={!current} onClick={() => current && world.moveMail(current.id, 'trash')} />
          </>
        ) : null}
        <div className="oe-split">
          <ToolButton icon="/icons/xp/oe-recv.png" label="Enviar/Receber" onClick={() => void sendRecv()} />
          <button type="button" className="oe-caret" aria-label="Mais opções de envio" onClick={() => { setRecvOpen((value) => !value); setCreateOpen(false) }}>▾</button>
          {recvOpen && (
            <div className="oe-drop">
              <button type="button" onClick={() => void sendRecv('both')}>Enviar e receber tudo</button>
              <button type="button" onClick={() => void sendRecv('receive')}>Receber tudo</button>
              <button type="button" onClick={() => void sendRecv('send')}>Enviar tudo</button>
            </div>
          )}
        </div>
        <ToolButton icon="/icons/xp/oe-book.png" label="Endereços" onClick={() => setView('address')} />
        <ToolButton icon="/icons/xp/search.png" label="Localizar" onClick={() => setView('find')} />
      </div>

      {composeOpen && (
        <div className="oe-compose-float window">
          <div className="title-bar">
            <div className="title-bar-text">{subject || 'Nova mensagem'}</div>
            <div className="title-bar-controls">
              <button type="button" aria-label="Close" onClick={() => setComposeOpen(false)} />
            </div>
          </div>
          <div className="oe-toolbar">
            <ToolButton icon="/icons/xp/oe-send.png" label="Enviar" onClick={() => void sendMail('outbox')} />
            <ToolButton icon="/icons/xp/oe-cut.png" label="Recortar" onClick={() => document.execCommand('cut')} />
            <ToolButton icon="/icons/xp/oe-copy.png" label="Copiar" onClick={() => document.execCommand('copy')} />
            <ToolButton icon="/icons/xp/oe-paste.png" label="Colar" onClick={() => document.execCommand('paste')} />
            <ToolButton icon="/icons/xp/oe-attach.png" label="Anexar" onClick={() => notify.push('Outlook Express', 'Os anexos ficam neste computador virtual.')} />
            <ToolButton icon="/icons/xp/oe-ident.png" label="Assinatura" onClick={() => insertSignature()} />
          </div>
          <div className="oe-compose">
            <label>
              Para:
              <input value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
            <label>
              Cc:
              <input value={cc} onChange={(event) => setCc(event.target.value)} />
            </label>
            <label>
              Assunto:
              <input value={subject} onChange={(event) => setSubject(event.target.value)} />
            </label>
            <div className="oe-format">
              <select defaultValue="Tahoma" onChange={(event) => document.execCommand('fontName', false, event.target.value)}>
                <option>Tahoma</option>
                <option>Verdana</option>
                <option>Arial</option>
                <option>Times New Roman</option>
              </select>
              <select defaultValue="2" onChange={(event) => document.execCommand('fontSize', false, event.target.value)}>
                <option value="2">10</option>
                <option value="3">12</option>
                <option value="4">14</option>
              </select>
              <button type="button" onClick={() => document.execCommand('bold')}><b>N</b></button>
              <button type="button" onClick={() => document.execCommand('italic')}><i>I</i></button>
              <button type="button" onClick={() => document.execCommand('underline')}><u>S</u></button>
            </div>
            <div ref={editor} className="oe-editor" contentEditable suppressContentEditableWarning />
            <div className="oe-compose-actions">
              <button type="button" onClick={() => void sendMail('drafts')}>Salvar rascunho</button>
              <button type="button" onClick={() => setComposeOpen(false)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      <div className={`oe-body ${showFolders ? '' : 'oe-body-wide'}`}>
        {showFolders && (
          <aside>
            {foldersOpen && (
              <div className="oe-folders">
                <p>
                  Pastas
                  <button type="button" aria-label="Fechar pastas" onClick={() => setFoldersOpen(false)}>×</button>
                </p>
                <button type="button" className={`oe-root ${folder === 'home' && view === 'home' ? 'active' : ''}`} onClick={() => openFolder('home')}>
                  <img src="/icons/xp/outlook.png" width={16} height={16} alt="" />
                  Outlook Express
                </button>
                {accounts.filter((item) => item.protocol !== 'local').map((account) => (
                  <button key={account.id} type="button" className="oe-account" onClick={() => { setOptions((currentOptions) => ({ ...currentOptions, activeAccountId: account.id })); openFolder('inbox') }}>
                    <img src="/icons/xp/oe-inbox.png" width={16} height={16} alt="" />
                    {account.incomingHost.replace(/^imap\./i, 'IMAP.').replace(/^pop\./i, 'POP.').toUpperCase() || account.name}
                  </button>
                ))}
                <button type="button" className="oe-local" onClick={() => setLocalOpen((value) => !value)}>
                  <img src="/icons/xp/oe-folders.png" width={16} height={16} alt="" />
                  Pastas locais
                </button>
                {localOpen && FOLDERS.map((item) => (
                  <button key={item.id} type="button" className={folder === item.id && view === 'folder' ? 'active' : ''} onClick={() => openFolder(item.id)}>
                    <img src={item.icon} width={16} height={16} alt="" />
                    {item.label}
                    {item.id === 'inbox' && unread > 0 ? ` (${unread})` : ''}
                    {item.id === 'outbox' && outbox.length > 0 ? ` (${outbox.length})` : ''}
                  </button>
                ))}
                {news && (
                  <button type="button" className={view === 'news' ? 'active' : ''} onClick={() => { setView('news'); setNewsGroup(null); setNewsTopic(null) }}>
                    <img src="/icons/xp/oe-news.png" width={16} height={16} alt="" />
                    {news.name}
                  </button>
                )}
              </div>
            )}
            {contactsOpen && (
              <div className="oe-contacts">
                <p>
                  <button type="button" className="oe-pane-title" onClick={() => setView('address')}>Contatos</button>
                  <button type="button" aria-label="Fechar contatos" onClick={() => setContactsOpen(false)}>×</button>
                </p>
                {contacts.length === 0 && <small>Não há contatos a serem exibidos. Clique em Contatos para criar um novo contato.</small>}
                {contacts.map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => openCompose({ to: `${contact.nick.toLowerCase()}@elo.local` })}
                  >
                    {contact.nick}
                  </button>
                ))}
              </div>
            )}
          </aside>
        )}

        <section>
          {view === 'home' && (
            <div className="oe-home">
              <div className="oe-banner">
                <div className="oe-wordmark">
                  <img src="/icons/xp/outlook.png" width={32} height={32} alt="" />
                  <div>
                    <strong>Outlook</strong>
                    <em>Express</em>
                    <small>para {user.nickname || user.name || user.username}</small>
                  </div>
                </div>
                <button type="button" className="oe-portal" onClick={() => launchApp('browser')}>
                  Ir para a Internet
                </button>
              </div>
              <div className="oe-searchbar">
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') setView('find')
                  }}
                  placeholder="Localizar uma mensagem..."
                />
                <div className="oe-ident-wrap">
                  <button type="button" className="oe-ident-btn" onClick={() => setIdentOpen((value) => !value)}>
                    Identidades ▾
                  </button>
                  {identOpen && (
                    <div className="oe-drop oe-ident-menu">
                      {accounts.map((account) => (
                        <button
                          key={account.id}
                          type="button"
                          onClick={() => {
                            setOptions((currentOptions) => ({ ...currentOptions, activeAccountId: account.id }))
                            setIdentOpen(false)
                            notify.push('Outlook Express', `Identidade ativa: ${account.name}`)
                          }}
                        >
                          {account.id === activeAccount?.id ? '✓ ' : ''}{account.name}
                        </button>
                      ))}
                      <button type="button" onClick={() => { setIdentOpen(false); setAccountsOpen(true) }}>Gerenciar identidades...</button>
                    </div>
                  )}
                </div>
              </div>
              <div className={`oe-home-grid ${tipOpen ? '' : 'oe-home-grid-wide'}`}>
                <div className="oe-home-main">
                  <h3><span>Email</span></h3>
                  <p className="oe-unread">
                    {unread === 0
                      ? <>Não há mensagens não lidas em sua <button type="button" className="oe-inline" onClick={() => openFolder('inbox')}>Caixa de entrada</button></>
                      : unread === 1
                        ? <>Há 1 mensagem não lida em sua <button type="button" className="oe-inline" onClick={() => openFolder('inbox')}>Caixa de entrada</button></>
                        : <>Há mensagens não lidas em sua <button type="button" className="oe-inline" onClick={() => openFolder('inbox')}>Caixa de entrada</button></>}
                  </p>
                  {accounts.every((item) => item.protocol === 'local') && (
                    <HomeLink onClick={() => { setAccountsOpen(true); setEditing(applyPreset(emptyAccount(), 'gmail')); setPresetId('gmail') }}>
                      Configurar uma conta de e-mail...
                    </HomeLink>
                  )}
                  <HomeLink icon="/icons/xp/oe-create.png" onClick={() => openCompose()}>
                    Criar uma nova mensagem de email
                  </HomeLink>
                  <HomeLink onClick={() => openFolder('inbox')}>
                    Ler mensagens
                  </HomeLink>
                  <h3><span>Grupos de notícias</span></h3>
                  {news ? (
                    <HomeLink icon="/icons/xp/oe-news.png" onClick={() => { setView('news'); setNewsGroup(null); setNewsTopic(null) }}>
                      Ler grupos de notícias...
                    </HomeLink>
                  ) : (
                    <HomeLink onClick={() => openNewsSetup()}>
                      Configurar uma conta do grupo de notícias...
                    </HomeLink>
                  )}
                  <h3><span>Contatos</span></h3>
                  <HomeLink icon="/icons/xp/oe-book.png" onClick={() => setView('address')}>
                    Abrir catálogo de endereços...
                  </HomeLink>
                  <HomeLink icon="/icons/xp/oe-people.png" onClick={() => setView('people')}>
                    Localizar pessoas...
                  </HomeLink>
                  <div className="oe-start field-row">
                    <input
                      id="oe-start-inbox"
                      type="checkbox"
                      checked={options.startInInbox}
                      onChange={(event) => setOptions((currentOptions) => ({ ...currentOptions, startInInbox: event.target.checked }))}
                    />
                    <label htmlFor="oe-start-inbox">Ir diretamente para a minha caixa de entrada quando o Outlook Express for iniciado.</label>
                  </div>
                </div>
                {tipOpen && (
                  <aside className="oe-tip">
                    <div className="oe-tip-head">
                      <strong>Dica do dia</strong>
                      <button type="button" aria-label="Fechar dica" onClick={() => setTipOpen(false)}>×</button>
                    </div>
                    <p>{TIPS[tip]}</p>
                    <div className="oe-tip-nav">
                      <button type="button" onClick={() => setTip((value) => (value + TIPS.length - 1) % TIPS.length)}>
                        ◀ Anterior
                      </button>
                      <button type="button" onClick={() => setTip((value) => (value + 1) % TIPS.length)}>
                        Avançar ▶
                      </button>
                    </div>
                  </aside>
                )}
              </div>
            </div>
          )}

          {(view === 'folder' || view === 'find') && (
            <div className="oe-mail">
              {view === 'find' && (
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Localizar uma mensagem..." />
              )}
              <div className="oe-list">
                <div className="oe-list-head">
                  <span>De</span>
                  <span>Assunto</span>
                  <span>Recebido</span>
                </div>
                {items.length === 0 && <p>Não há mensagens nesta pasta.</p>}
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`${item.read ? '' : 'unread'} ${selected === item.id ? 'active' : ''}`}
                    onClick={() => {
                      setSelected(item.id)
                      if (folder !== 'outbox') world.markMail(item.id, true)
                    }}
                  >
                    <span>{item.from}</span>
                    <span>{item.subject}</span>
                    <span>{item.historicalDate}</span>
                  </button>
                ))}
              </div>
              <article>
                {current ? (
                  <>
                    <h3>{current.subject}</h3>
                    <p>De: {current.from}</p>
                    <p>Para: {current.to}</p>
                    <p>{current.body}</p>
                  </>
                ) : (
                  <p>Selecione uma mensagem para ler.</p>
                )}
              </article>
            </div>
          )}

          {view === 'address' && (
            <div className="oe-address">
              <h3>Catálogo de endereços</h3>
              {contacts.length === 0 && <p>Não há contatos a serem exibidos.</p>}
              {contacts.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => openCompose({ to: `${contact.nick.toLowerCase()}@elo.local` })}
                >
                  {contact.nick} — {contact.name}
                </button>
              ))}
              <button type="button" className="oe-link" onClick={() => setView('people')}>Localizar pessoas...</button>
            </div>
          )}

          {view === 'people' && (
            <div className="oe-address">
              <h3>Localizar pessoas</h3>
              <input value={peopleQuery} onChange={(event) => setPeopleQuery(event.target.value)} placeholder="Nome ou apelido" />
              {people.length === 0 && <p>Nenhuma pessoa encontrada.</p>}
              {people.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => openCompose({ to: `${person.nick.toLowerCase()}@elo.local` })}
                >
                  {person.nick} — {person.name} ({person.city})
                </button>
              ))}
            </div>
          )}

          {view === 'news' && (
            <div className="oe-news">
              {!news ? (
                <p>
                  Nenhuma conta de grupo de notícias está configurada.{' '}
                  <button type="button" className="oe-inline" onClick={() => openNewsSetup()}>Configurar uma conta do grupo de notícias...</button>
                </p>
              ) : (
                <>
                  <h3>{news.name} — {news.server}</h3>
                  {!newsGroup && groups.map((group) => (
                    <button key={group.id} type="button" className="oe-link" onClick={() => { setNewsGroup(group.id); setNewsTopic(null) }}>
                      {group.name} ({group.topics.length})
                    </button>
                  ))}
                  {currentGroup && !newsTopic && (
                    <>
                      <button type="button" className="oe-inline" onClick={() => setNewsGroup(null)}>Voltar aos grupos</button>
                      <h3>{currentGroup.name}</h3>
                      <p>{currentGroup.description}</p>
                      {currentGroup.topics.map((topic) => (
                        <button key={topic.id} type="button" className="oe-link" onClick={() => setNewsTopic(topic)}>
                          {topic.title}
                        </button>
                      ))}
                    </>
                  )}
                  {newsTopic && currentGroup && (
                    <article>
                      <button type="button" className="oe-inline" onClick={() => setNewsTopic(null)}>Voltar a {currentGroup.name}</button>
                      <h3>{newsTopic.title}</h3>
                      <p>{newsTopic.body}</p>
                      {newsTopic.replies.map((reply, index) => (
                        <p key={`${newsTopic.id}-${index}`}>{reply.body}</p>
                      ))}
                      <button type="button" className="oe-link" onClick={() => openCompose({ subject: `Re: ${newsTopic.title}`, body: newsTopic.body })}>
                        Responder por e-mail
                      </button>
                    </article>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      </div>

      <footer className="oe-status">
        <span>
          <img src="/icons/xp/oe-online.png" width={16} height={16} alt="" />
          {status}
        </span>
        <span>{unread > 0 ? `${unread} não lida(s)` : 'Nenhuma mensagem nova'}</span>
      </footer>

      {accountsOpen && (
        <div className="oe-dialog">
          <div className="window oe-dialog-win">
            <div className="title-bar">
              <div className="title-bar-text">Contas na Internet</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" onClick={() => setAccountsOpen(false)} />
              </div>
            </div>
            <div className="window-body">
              <div className="oe-account-list">
                {accounts.map((account) => (
                  <button key={account.id} type="button" onClick={() => { setEditing(account); setAccountTab('general') }}>
                    <b>{account.name}</b>
                    <span>{account.email}</span>
                  </button>
                ))}
              </div>
              <div className="oe-dialog-actions">
                <button type="button" onClick={() => { setEditing(applyPreset(emptyAccount(), presetId)); setAccountTab('general') }}>Adicionar...</button>
                <button type="button" disabled={!editing} onClick={() => editing && persistAccounts(accounts.filter((item) => item.id !== editing.id))}>Remover</button>
                <button type="button" onClick={() => setAccountsOpen(false)}>Fechar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="oe-dialog">
          <div className="window oe-dialog-win oe-props">
            <div className="title-bar">
              <div className="title-bar-text">Propriedades de {editing.name || 'conta de e-mail'}</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" onClick={() => setEditing(null)} />
              </div>
            </div>
            <div className="window-body">
              <div className="oe-tabs">
                {([
                  ['general', 'Geral'],
                  ['servers', 'Servidores'],
                  ['connection', 'Conexão'],
                  ['security', 'Segurança'],
                  ['advanced', 'Avançado'],
                ] as const).map(([id, label]) => (
                  <button key={id} type="button" className={accountTab === id ? 'active' : ''} onClick={() => setAccountTab(id)}>
                    {label}
                  </button>
                ))}
              </div>
              {accountTab === 'general' && (
                <div className="oe-props-body">
                  <fieldset>
                    <legend>Conta de e-mail</legend>
                    <p>Digite o nome pelo qual você quer identificar esta conta. Por exemplo: "Trabalho" ou "Hotmail".</p>
                    <label>Conta<input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
                    <label>Provedor
                      <select value={presetId} onChange={(event) => { setPresetId(event.target.value); setEditing(applyPreset(editing, event.target.value)) }}>
                        {MAIL_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
                      </select>
                    </label>
                  </fieldset>
                  <fieldset>
                    <legend>Informações do usuário</legend>
                    <label>Nome<input value={editing.displayName} onChange={(event) => setEditing({ ...editing, displayName: event.target.value })} /></label>
                    <label>Organização<input value={editing.organization} onChange={(event) => setEditing({ ...editing, organization: event.target.value })} /></label>
                    <label>Endereço de e-mail<input value={editing.email} onChange={(event) => setEditing({ ...editing, email: event.target.value, username: editing.username || event.target.value })} /></label>
                    <label>Endereço para resposta<input value={editing.replyTo} onChange={(event) => setEditing({ ...editing, replyTo: event.target.value })} /></label>
                  </fieldset>
                  <label className="oe-check">
                    <input type="checkbox" checked={editing.include} onChange={(event) => setEditing({ ...editing, include: event.target.checked })} />
                    Incluir esta conta ao receber e-mail ou sincronizar
                  </label>
                </div>
              )}
              {accountTab === 'servers' && (
                <div className="oe-props-body">
                  <label>Tipo de servidor
                    <select value={editing.protocol} onChange={(event) => setEditing({ ...editing, protocol: event.target.value as MailAccount['protocol'] })}>
                      <option value="local">Local</option>
                      <option value="imap">IMAP</option>
                      <option value="pop3">POP3</option>
                    </select>
                  </label>
                  <label>Servidor de entrada<input value={editing.incomingHost} onChange={(event) => setEditing({ ...editing, incomingHost: event.target.value })} /></label>
                  <label>Servidor de saída (SMTP)<input value={editing.outgoingHost} onChange={(event) => setEditing({ ...editing, outgoingHost: event.target.value })} /></label>
                  <label>Usuário<input value={editing.username} onChange={(event) => setEditing({ ...editing, username: event.target.value })} /></label>
                  <label>Senha<input type="password" value={editing.password} onChange={(event) => setEditing({ ...editing, password: event.target.value })} /></label>
                  <p className="oe-hint">Gmail, Outlook.com e Yahoo costumam pedir uma senha de aplicativo.</p>
                </div>
              )}
              {accountTab === 'connection' && (
                <div className="oe-props-body">
                  <p>A conexão usa a Internet deste computador, pelo proxy local do Outlook Express.</p>
                </div>
              )}
              {accountTab === 'security' && (
                <div className="oe-props-body">
                  <label className="oe-check"><input type="checkbox" checked={editing.incomingSsl} onChange={(event) => setEditing({ ...editing, incomingSsl: event.target.checked })} /> Usar SSL no servidor de entrada</label>
                  <label className="oe-check"><input type="checkbox" checked={editing.outgoingSsl} onChange={(event) => setEditing({ ...editing, outgoingSsl: event.target.checked })} /> Usar SSL/TLS no servidor de saída</label>
                </div>
              )}
              {accountTab === 'advanced' && (
                <div className="oe-props-body">
                  <label>Porta de entrada<input type="number" value={editing.incomingPort} onChange={(event) => setEditing({ ...editing, incomingPort: Number(event.target.value) })} /></label>
                  <label>Porta de saída<input type="number" value={editing.outgoingPort} onChange={(event) => setEditing({ ...editing, outgoingPort: Number(event.target.value) })} /></label>
                </div>
              )}
              <div className="oe-dialog-actions">
                <button type="button" onClick={() => void saveEditedAccount()}>OK</button>
                <button type="button" onClick={() => setEditing(null)}>Cancelar</button>
                <button type="button" onClick={() => {
                  if (editing.protocol === 'local') {
                    notify.push('Outlook Express', 'A conta local já está pronta.')
                    return
                  }
                  void testAccount(editing).then(() => notify.push('Outlook Express', 'A conta conectou.')).catch((error: Error) => notify.push('Outlook Express', error.message))
                }}>Aplicar / Testar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {newsOpen && (
        <div className="oe-dialog">
          <div className="window oe-dialog-win">
            <div className="title-bar">
              <div className="title-bar-text">Conta de grupo de notícias</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" onClick={() => setNewsOpen(false)} />
              </div>
            </div>
            <div className="window-body oe-props-body">
              <p>Informe o nome da conta e o servidor de notícias deste computador.</p>
              <label>Nome<input value={newsDraft.name} onChange={(event) => setNewsDraft({ ...newsDraft, name: event.target.value })} /></label>
              <label>Servidor<input value={newsDraft.server} onChange={(event) => setNewsDraft({ ...newsDraft, server: event.target.value })} /></label>
              <div className="oe-dialog-actions">
                <button type="button" onClick={() => saveNewsAccount()}>OK</button>
                <button type="button" onClick={() => setNewsOpen(false)}>Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {optionsOpen && (
        <div className="oe-dialog">
          <div className="window oe-dialog-win">
            <div className="title-bar">
              <div className="title-bar-text">Opções</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" onClick={() => setOptionsOpen(false)} />
              </div>
            </div>
            <div className="window-body">
              <div className="oe-tabs">
                <button type="button" className={optionsTab === 'general' ? 'active' : ''} onClick={() => setOptionsTab('general')}>Geral</button>
                <button type="button" className={optionsTab === 'signatures' ? 'active' : ''} onClick={() => setOptionsTab('signatures')}>Assinaturas</button>
              </div>
              {optionsTab === 'general' && (
                <div className="oe-props-body">
                  <label className="oe-check"><input type="checkbox" checked={options.startInInbox} onChange={(event) => setOptions({ ...options, startInInbox: event.target.checked })} /> Ao iniciar, ir direto para a Caixa de entrada</label>
                  <label className="oe-check"><input type="checkbox" checked={options.playSound} onChange={(event) => setOptions({ ...options, playSound: event.target.checked })} /> Tocar som quando chegar mensagem nova</label>
                  <label className="oe-check"><input type="checkbox" checked={options.checkOnStart} onChange={(event) => setOptions({ ...options, checkOnStart: event.target.checked })} /> Verificar mensagens ao abrir</label>
                </div>
              )}
              {optionsTab === 'signatures' && (
                <div className="oe-props-body">
                  <p>Digite a assinatura que será inserida nas novas mensagens.</p>
                  <textarea value={options.signature} onChange={(event) => setOptions({ ...options, signature: event.target.value })} rows={5} />
                </div>
              )}
              <div className="oe-dialog-actions">
                <button type="button" onClick={() => setOptionsOpen(false)}>OK</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
