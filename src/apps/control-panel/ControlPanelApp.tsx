import { useEffect, useMemo, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { exportBackup, importBackup, persistApp, wipeAccount } from '../../data/persist'
import { launchApp } from '../launch'
import { installedApps } from '../registry'
import { useWineCatalog } from '../../wine/catalog'
import { AVATARS } from '../../data/seed/avatars'
import { t } from '../../shared/i18n'
import { notifySecurityChanged } from '../../os/security/alerts'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { APP_CORRESPONDENCE, RESOURCE_INVENTORY, RESEARCH_SOURCES, isRetro7Available, osVersionLabel } from '../../os/historical/catalog'
import { sounds } from '../../shared/audio'
import { MenuBar } from '../../os/menus/MenuBar'
import { ExplorerToolIcon } from '../icons'
import { useWindows } from '../../os/window-manager/store'
import { hideClippy, summonClippy } from '../../os/clippy/store'
import { AppletIcon, CategoryIcon, PaneGlyph, type AppletIconId, type CategoryIconId } from './ControlPanelIcons'
import { uiPair } from '../../shared/ui'


type ViewMode = 'category' | 'classic'
type IconSize = 'large' | 'icons' | 'list'
type CategoryId = CategoryIconId
type AppletId = AppletIconId | 'inventory' | 'privacy'

interface Location {
  view: ViewMode
  category: CategoryId | null
}

interface CategoryDef {
  id: CategoryId
  pt: string
  en: string
  open?: AppletId
  tasks: { pt: string; en: string; applet: AppletId; tab?: string }[]
  applets: AppletId[]
}

const CATEGORIES: CategoryDef[] = [
  {
    id: 'appearance',
    pt: 'Aparência e temas',
    en: 'Appearance and Themes',
    tasks: [
      { pt: 'Alterar o tema do computador', en: "Change the computer's theme", applet: 'display', tab: 'themes' },
      { pt: 'Alterar o plano de fundo da área de trabalho', en: 'Change the desktop background', applet: 'display', tab: 'desktop' },
      { pt: 'Escolher uma proteção de tela', en: 'Choose a screen saver', applet: 'display', tab: 'screensaver' },
      { pt: 'Alterar a resolução da tela', en: 'Change the screen resolution', applet: 'display', tab: 'settings' },
    ],
    applets: ['display', 'taskbar', 'folder'],
  },
  {
    id: 'network',
    pt: 'Conexões de rede e de Internet',
    en: 'Network and Internet Connections',
    tasks: [
      { pt: 'Configurar ou alterar a conexão com a Internet', en: 'Set up or change your Internet connection', applet: 'internet' },
      { pt: 'Criar uma conexão com a rede em seu local de trabalho', en: 'Create a connection to the network at your workplace', applet: 'network' },
      { pt: 'Configurar ou alterar uma rede doméstica ou de pequena empresa', en: 'Set up or change your home or small office network', applet: 'netsetup' },
      { pt: 'Configurar uma rede sem fio para uma casa ou pequena empresa', en: 'Set up a wireless network for a home or small office', applet: 'wireless' },
      { pt: 'Alterar as configurações do Firewall do Windows', en: 'Change Windows Firewall settings', applet: 'firewall' },
    ],
    applets: ['internet', 'network', 'netsetup', 'firewall', 'wireless'],
  },
  { id: 'programs', pt: 'Adicionar ou remover programas', en: 'Add or Remove Programs', open: 'apps', tasks: [], applets: ['apps'] },
  {
    id: 'sounds',
    pt: 'Sons, fala e dispositivos de áudio',
    en: 'Sounds, Speech, and Audio Devices',
    tasks: [
      { pt: 'Ajustar o volume do sistema', en: 'Adjust the system volume', applet: 'sounds' },
      { pt: 'Alterar o esquema de som', en: 'Change the sound scheme', applet: 'sounds' },
      { pt: 'Alterar as configurações de alto-falante', en: 'Change the speaker settings', applet: 'sounds' },
    ],
    applets: ['sounds', 'speech'],
  },
  {
    id: 'performance',
    pt: 'Desempenho e manutenção',
    en: 'Performance and Maintenance',
    tasks: [
      { pt: 'Consultar informações básicas sobre o computador', en: 'See basic information about your computer', applet: 'system' },
      { pt: 'Ajustar efeitos visuais', en: 'Adjust visual effects', applet: 'system' },
      { pt: 'Liberar espaço no disco rígido', en: 'Free up space on your hard disk', applet: 'system' },
      { pt: 'Fazer backup dos dados', en: 'Back up your data', applet: 'admin' },
      { pt: 'Reorganizar itens no disco rígido para que os programas sejam executados mais rapidamente', en: 'Rearrange items on your hard disk to make programs run faster', applet: 'admin' },
    ],
    applets: ['admin', 'tasks', 'power', 'system'],
  },
  {
    id: 'hardware',
    pt: 'Impressoras e outros itens de hardware',
    en: 'Printers and Other Hardware',
    tasks: [
      { pt: 'Exibir impressoras ou impressoras de fax instaladas', en: 'View installed printers or fax printers', applet: 'printers' },
      { pt: 'Adicionar uma impressora', en: 'Add a printer', applet: 'printers' },
    ],
    applets: ['game', 'keyboard', 'mouse', 'modem', 'printers', 'scanners'],
  },
  { id: 'accounts', pt: 'Contas de usuário', en: 'User Accounts', open: 'account', tasks: [], applets: ['account'] },
  {
    id: 'regional',
    pt: 'Opções de data, hora, idioma e região',
    en: 'Date, Time, Language, and Regional Options',
    tasks: [
      { pt: 'Alterar a data e a hora', en: 'Change the date and time', applet: 'datetime' },
      { pt: 'Alterar o formato de números, datas e horas', en: 'Change the format of numbers, dates, and times', applet: 'regional' },
      { pt: 'Adicionar outros idiomas', en: 'Add other languages', applet: 'regional' },
    ],
    applets: ['datetime', 'regional'],
  },
  {
    id: 'accessibility',
    pt: 'Opções de acessibilidade',
    en: 'Accessibility Options',
    tasks: [
      { pt: 'Ajustar o contraste do texto e das cores', en: 'Adjust the contrast for text and colors', applet: 'accessibility' },
      { pt: 'Configurar o Windows para funcionar para visão, audição e mobilidade', en: 'Configure Windows to work for vision, hearing, and mobility needs', applet: 'accessibility' },
    ],
    applets: ['accessibility'],
  },
]

const APPLETS: { id: AppletId; pt: string; en: string; classicPt?: string; icon: AppletIconId }[] = [
  { id: 'hardware', pt: 'Adicionar hardware', en: 'Add Hardware', icon: 'hardware' },
  { id: 'apps', pt: 'Adicionar ou remover programas', en: 'Add or Remove Programs', classicPt: 'Adicionar ou remover …', icon: 'apps' },
  { id: 'updates', pt: 'Atualizações automáticas', en: 'Automatic Updates', icon: 'updates' },
  { id: 'taskbar', pt: 'Barra de tarefas e menu Iniciar', en: 'Taskbar and Start Menu', icon: 'taskbar' },
  { id: 'cardspace', pt: 'Windows CardSpace', en: 'Windows CardSpace', icon: 'cardspace' },
  { id: 'security', pt: 'Central de Segurança', en: 'Security Center', icon: 'security' },
  { id: 'network', pt: 'Conexões de rede', en: 'Network Connections', icon: 'network' },
  { id: 'netsetup', pt: 'Configuração de Rede', en: 'Network Setup Wizard', icon: 'netsetup' },
  { id: 'wireless', pt: 'Configuração de Rede sem Fio', en: 'Wireless Network Setup Wizard', icon: 'wireless' },
  { id: 'account', pt: 'Contas de usuário', en: 'User Accounts', icon: 'account' },
  { id: 'game', pt: 'Controladores de jogo', en: 'Game Controllers', icon: 'game' },
  { id: 'datetime', pt: 'Data e hora', en: 'Date and Time', icon: 'datetime' },
  { id: 'speech', pt: 'Fala', en: 'Speech', icon: 'speech' },
  { id: 'admin', pt: 'Ferramentas administrativas', en: 'Administrative Tools', icon: 'admin' },
  { id: 'firewall', pt: 'Firewall do Windows', en: 'Windows Firewall', icon: 'firewall' },
  { id: 'fonts', pt: 'Fontes', en: 'Fonts', icon: 'fonts' },
  { id: 'printers', pt: 'Impressoras e aparelhos de fax', en: 'Printers and Faxes', icon: 'printers' },
  { id: 'mouse', pt: 'Mouse', en: 'Mouse', icon: 'mouse' },
  { id: 'internet', pt: 'Opções da Internet', en: 'Internet Options', icon: 'internet' },
  { id: 'accessibility', pt: 'Opções de acessibilidade', en: 'Accessibility Options', icon: 'accessibility' },
  { id: 'power', pt: 'Opções de energia', en: 'Power Options', icon: 'power' },
  { id: 'folder', pt: 'Opções de pasta', en: 'Folder Options', icon: 'folder' },
  { id: 'modem', pt: 'Opções de telefone e modem', en: 'Phone and Modem Options', icon: 'modem' },
  { id: 'regional', pt: 'Opções regionais e de idioma', en: 'Regional and Language Options', icon: 'regional' },
  { id: 'scanners', pt: 'Scanners e câmeras', en: 'Scanners and Cameras', icon: 'scanners' },
  { id: 'system', pt: 'Sistema', en: 'System', icon: 'system' },
  { id: 'sounds', pt: 'Sons e dispositivos de áudio', en: 'Sounds and Audio Devices', icon: 'sounds' },
  { id: 'tasks', pt: 'Tarefas agendadas', en: 'Scheduled Tasks', icon: 'tasks' },
  { id: 'keyboard', pt: 'Teclado', en: 'Keyboard', icon: 'keyboard' },
  { id: 'display', pt: 'Vídeo', en: 'Display', icon: 'display' },
  { id: 'inventory', pt: 'Inventário', en: 'Inventory', icon: 'admin' },
  { id: 'privacy', pt: 'Privacidade', en: 'Privacy', icon: 'security' },
]

const CLASSIC_APPLETS: AppletId[] = [
  'hardware',
  'apps',
  'updates',
  'taskbar',
  'security',
  'network',
  'netsetup',
  'wireless',
  'account',
  'game',
  'datetime',
  'speech',
  'admin',
  'firewall',
  'fonts',
  'printers',
  'mouse',
  'internet',
  'accessibility',
  'power',
  'folder',
  'modem',
  'regional',
  'scanners',
  'system',
  'sounds',
  'tasks',
  'keyboard',
  'display',
  'cardspace',
]

const SECTION_ALIAS: Record<string, AppletId> = {
  wallpaper: 'display',
  volume: 'sounds',
  cursor: 'mouse',
  language: 'regional',
  theme: 'display',
  screensaver: 'display',
  resolution: 'display',
  windows: 'display',
}

const VIEW_KEY = 'itm-cpl-view'

function appletById(id: AppletId) {
  return APPLETS.find((item) => item.id === id) ?? APPLETS[0]
}

function resolveApplet(section?: string): AppletId | null {
  if (!section) return null
  if (SECTION_ALIAS[section]) return SECTION_ALIAS[section]
  return APPLETS.some((item) => item.id === section) ? (section as AppletId) : null
}

function readStoredView(): ViewMode {
  try {
    return sessionStorage.getItem(VIEW_KEY) === 'classic' ? 'classic' : 'category'
  } catch {
    return 'category'
  }
}

function displayTab(section?: string): string {
  if (section === 'theme') return 'themes'
  if (section === 'screensaver') return 'screensaver'
  if (section === 'windows') return 'appearance'
  if (section === 'resolution') return 'settings'
  return 'desktop'
}

export function ControlPanelApp({ windowId, payload, setTitle }: Partial<AppLaunchContext> = {}) {
  const session = useSession()
  const clock = useClock()
  const language = session.settings.language
  const winePrograms = useWineCatalog((state) => state.programs)
  const pt = language === 'pt'
  const startApplet = resolveApplet(payload?.section)
  const [view, setView] = useState<ViewMode>(readStoredView)
  const [category, setCategory] = useState<CategoryId | null>(null)
  const [dialog, setDialog] = useState<AppletId | null>(startApplet && startApplet !== 'display' && startApplet !== 'security' ? startApplet : null)
  const [history, setHistory] = useState<Location[]>([{ view: readStoredView(), category: null }])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [foldersPane, setFoldersPane] = useState(false)
  const [iconSize, setIconSize] = useState<IconSize>('icons')
  const [updatesMode, setUpdatesMode] = useState<'auto' | 'download' | 'notify' | 'off' | 'unset'>(() => (localStorage.getItem('itm-cpl-updates') as 'auto' | 'download' | 'notify' | 'off' | 'unset' | null) ?? 'unset')
  const [firewallOn, setFirewallOn] = useState(() => localStorage.getItem('itm-cpl-firewall') !== 'off')
  const [printers, setPrinters] = useState<string[]>([])
  const [printerDraft, setPrinterDraft] = useState('')
  const [hideProtected, setHideProtected] = useState(() => localStorage.getItem('itm-cpl-hide') !== '0')
  const [singleClick, setSingleClick] = useState(() => localStorage.getItem('itm-cpl-click') === '1')
  const [keyDelay, setKeyDelay] = useState(1)
  const [keyRate, setKeyRate] = useState(31)
  const [powerScheme, setPowerScheme] = useState('home')
  const [cards, setCards] = useState<string[]>([])
  const [cardDraft, setCardDraft] = useState('')
  const [hardwareScan, setHardwareScan] = useState<'idle' | 'done'>('idle')
  const [scheduled, setScheduled] = useState<string[]>([])
  const [taskDraft, setTaskDraft] = useState('')
  const date = clock.currentDate()
  const currentCategory = CATEGORIES.find((item) => item.id === category) ?? null
  const address = currentCategory
    ? `${uiPair(language, "Painel de controle", "Control Panel")} > ${uiPair(language, currentCategory.pt, currentCategory.en)}`
    : uiPair(language, "Painel de controle", "Control Panel")

  const go = (next: Location, push = true) => {
    setView(next.view)
    setCategory(next.category)
    try {
      sessionStorage.setItem(VIEW_KEY, next.view)
    } catch {
      /* ignore quota */
    }
    if (!push) return
    setHistory((current) => [...current.slice(0, historyIndex + 1), next])
    setHistoryIndex((current) => current + 1)
  }

  useEffect(() => {
    localStorage.setItem('itm-cpl-updates', updatesMode)
    localStorage.setItem('itm-cpl-firewall', firewallOn ? 'on' : 'off')
    localStorage.setItem('itm-cpl-hide', hideProtected ? '1' : '0')
    localStorage.setItem('itm-cpl-click', singleClick ? '1' : '0')
    notifySecurityChanged()
  }, [updatesMode, firewallOn, hideProtected, singleClick])

  useEffect(() => {
    const next = resolveApplet(payload?.section)
    if (!next) return
    if (next === 'display') {
      launchApp('display', { tab: displayTab(payload?.section) })
      return
    }
    if (next === 'security') {
      launchApp('security-center')
      return
    }
    if (next === 'account') {
      launchApp('user-accounts', { view: 'picture' })
      return
    }
    setDialog(next)
  }, [payload?.section])

  useEffect(() => {
    if (!setTitle) return
    setTitle(t(language, 'controlPanel'))
  }, [language, setTitle])

  useEffect(() => {
    const sync = () => {
      setFirewallOn(localStorage.getItem('itm-cpl-firewall') !== 'off')
      setUpdatesMode((localStorage.getItem('itm-cpl-updates') as 'auto' | 'download' | 'notify' | 'off' | 'unset' | null) ?? 'unset')
    }
    window.addEventListener('itm-security', sync)
    return () => window.removeEventListener('itm-security', sync)
  }, [])

  const openApplet = (id: AppletId, tab?: string) => {
    sounds.click()
    if (id === 'display') {
      launchApp('display', { tab: tab ?? 'desktop' })
      return
    }
    if (id === 'datetime') {
      launchApp('datetime')
      return
    }
    if (id === 'taskbar') {
      launchApp('taskbar')
      return
    }
    if (id === 'security') {
      launchApp('security-center')
      return
    }
    if (id === 'account') {
      launchApp('user-accounts', { view: 'picture' })
      return
    }
    setDialog(id)
  }

  const openCategory = (id: CategoryId) => {
    const item = CATEGORIES.find((entry) => entry.id === id)
    if (item?.open) {
      openApplet(item.open)
      return
    }
    go({ view: 'category', category: id })
  }

  const classicItems = useMemo(
    () => CLASSIC_APPLETS.map((id) => appletById(id)).sort((a, b) => uiPair(language, a.pt, a.en).localeCompare(uiPair(language, b.pt, b.en), language === 'pt' ? 'pt' : language === 'es' ? 'es' : 'en')),
    [language],
  )

  const leftCategories = CATEGORIES.slice(0, 5)
  const rightCategories = CATEGORIES.slice(5)

  return (
    <div className="xp-explorer cpl">
      <MenuBar
        menus={[
          {
            label: uiPair(language, "Arquivo", "File"),
            items: [{ label: uiPair(language, "Fechar", "Close"), onClick: () => windowId && useWindows.getState().close(windowId) }],
          },
          {
            label: uiPair(language, "Editar", "Edit"),
            items: [{ label: uiPair(language, "Selecionar tudo", "Select all"), onClick: () => go({ view: 'classic', category: null }) }],
          },
          {
            label: uiPair(language, "Exibir", "View"),
            items: [
              { label: uiPair(language, "Modo de exibição por categoria", "Category view"), onClick: () => go({ view: 'category', category: null }) },
              { label: uiPair(language, "Modo de exibição clássico", "Classic view"), onClick: () => go({ view: 'classic', category: null }) },
              { separator: true, label: '' },
              { label: uiPair(language, "Ícones grandes", "Large icons"), onClick: () => setIconSize('large') },
              { label: uiPair(language, "Ícones", "Icons"), onClick: () => setIconSize('icons') },
              { label: uiPair(language, "Lista", "List"), onClick: () => setIconSize('list') },
            ],
          },
          {
            label: uiPair(language, "Favoritos", "Favorites"),
            items: [{ label: uiPair(language, "Painel de controle", "Control Panel"), onClick: () => go({ view, category: null }) }],
          },
          {
            label: uiPair(language, "Ferramentas", "Tools"),
            items: [
              { label: uiPair(language, "Opções de pasta...", "Folder options..."), onClick: () => openApplet('folder') },
              { label: uiPair(language, "Inventário", "Inventory"), onClick: () => openApplet('inventory') },
            ],
          },
          {
            label: uiPair(language, "Ajuda", "Help"),
            items: [
              { label: uiPair(language, "Ajuda e suporte", "Help and Support"), onClick: () => summonClippy() },
              { label: uiPair(language, "Mostrar o Assistente do Office", "Show the Office Assistant"), onClick: () => summonClippy() },
              { label: uiPair(language, "Ocultar o Assistente do Office", "Hide the Office Assistant"), onClick: () => hideClippy() },
              { label: uiPair(language, "Sobre o Painel de controle", "About Control Panel"), onClick: () => window.alert(uiPair(language, "Painel de controle do Windows XP.", "Windows XP Control Panel.")) },
            ],
          },
        ]}
      />
      <div className={`xp-explorer-toolbar ${view === 'classic' ? 'cpl-toolbar-icons' : ''}`}>
        <button
          type="button"
          disabled={historyIndex <= 0}
          onClick={() => {
            const next = history[historyIndex - 1]
            if (!next) return
            setHistoryIndex(historyIndex - 1)
            go(next, false)
          }}
        >
          <ExplorerToolIcon kind="back" />
          {view === 'category' ? (uiPair(language, "Voltar", "Back")) : null}
          <span className="cpl-drop">▾</span>
        </button>
        <button
          type="button"
          disabled={historyIndex >= history.length - 1}
          onClick={() => {
            const next = history[historyIndex + 1]
            if (!next) return
            setHistoryIndex(historyIndex + 1)
            go(next, false)
          }}
        >
          <ExplorerToolIcon kind="forward" />
          <span className="cpl-drop">▾</span>
        </button>
        <button type="button" disabled={!category} onClick={() => go({ view, category: null })}>
          <ExplorerToolIcon kind="up" />
        </button>
        <span className="cpl-tool-sep" />
        <button type="button" onClick={() => launchApp('explorer', { folderId: 'computer', search: '1' })}>
          <ExplorerToolIcon kind="search" />
          {view === 'category' ? (uiPair(language, "Pesquisar", "Search")) : null}
        </button>
        <button type="button" className={foldersPane ? 'active' : ''} onClick={() => setFoldersPane((value) => !value)}>
          <ExplorerToolIcon kind="folders" />
          {view === 'category' ? (uiPair(language, "Pastas", "Folders")) : null}
        </button>
        <button type="button" onClick={() => setIconSize((value) => (value === 'icons' ? 'list' : value === 'list' ? 'large' : 'icons'))}>
          <ExplorerToolIcon kind="views" />
          <span className="cpl-drop">▾</span>
        </button>
      </div>
      <div className="xp-address">
        <span>{uiPair(language, "Endereço", "Address")}</span>
        <div className="xp-address-field">
          <img src="/icons/xp/control-panel.png" width={16} height={16} alt="" />
          <input readOnly value={address} />
          <span className="xp-address-drop" aria-hidden="true">▾</span>
        </div>
        <button type="button" className="xp-go" onClick={() => go({ view, category: null })}>
          <img className="xp-go-arrow" src="/icons/xp/go.png" width={16} height={16} alt="" draggable={false} />
          {uiPair(language, "Ir", "Go")}
        </button>
      </div>
      <div className={`xp-explorer-body ${foldersPane ? 'cpl-with-folders' : ''}`}>
        {foldersPane ? (
          <aside className="xp-folder-tree cpl-folders">
            <strong>{uiPair(language, "Pastas", "Folders")}</strong>
            <button type="button" className={!category ? 'active' : ''} onClick={() => go({ view, category: null })}>
              {uiPair(language, "Painel de controle", "Control Panel")}
            </button>
            {CATEGORIES.map((item) => (
              <button key={item.id} type="button" className={category === item.id ? 'active' : ''} onClick={() => openCategory(item.id)}>
                {uiPair(language, item.pt, item.en)}
              </button>
            ))}
          </aside>
        ) : (
          <aside className="xp-places">
            <section>
              <div className="xp-pane-head cpl-pane-head-main">
                <span className="cpl-pane-title">
                  <img src="/icons/xp/control-panel.png" width={22} height={22} alt="" />
                  {uiPair(language, "Painel de controle", "Control Panel")}
                </span>
                <span className="cpl-pane-toggle">⌃</span>
              </div>
              {view === 'category' ? (
                <button type="button" onClick={() => go({ view: 'classic', category: null })}>
                  <PaneGlyph kind="switch" />
                  {uiPair(language, "Alternar para o modo de exibição clássico", "Switch to Classic View")}
                </button>
              ) : (
                <button type="button" onClick={() => go({ view: 'category', category: null })}>
                  <PaneGlyph kind="switch" />
                  {uiPair(language, "Alternar para o modo de exibição por categoria", "Switch to Category View")}
                </button>
              )}
            </section>
            {currentCategory && (
              <section>
                <div className="xp-pane-head">
                  {uiPair(language, currentCategory.pt, currentCategory.en)}
                  <span className="cpl-pane-toggle">⌃</span>
                </div>
                {(currentCategory.tasks.length
                  ? currentCategory.tasks
                  : currentCategory.applets.map((id) => ({ pt: appletById(id).pt, en: appletById(id).en, applet: id, tab: undefined as string | undefined }))
                ).map((task) => (
                  <button key={`${task.applet}-${task.pt}`} type="button" onClick={() => openApplet(task.applet, task.tab)}>
                    <AppletIcon id={appletById(task.applet).icon} size={16} />
                    {uiPair(language, task.pt, task.en)}
                  </button>
                ))}
              </section>
            )}
            <section>
              <div className="xp-pane-head">
                {uiPair(language, "Consulte também", "See Also")}
                <span className="cpl-pane-toggle">⌃</span>
              </div>
              <button type="button" onClick={() => openApplet('updates')}>
                <PaneGlyph kind="update" />
                Windows Update
              </button>
              <button type="button" onClick={() => summonClippy()}>
                <PaneGlyph kind="help" />
                {uiPair(language, "Ajuda e suporte", "Help and Support")}
              </button>
            </section>
          </aside>
        )}
        <div className={`cpl-main ${view === 'category' && !category ? 'cpl-home' : ''}`}>
          {view === 'category' && !category ? (
            <>
              <h1>{uiPair(language, "Escolha uma categoria", "Pick a category")}</h1>
              <img className="cpl-watermark" src="/icons/start-emblem.png" alt="" aria-hidden="true" />
              <div className="cpl-categories">
                <div>
                  {leftCategories.map((item) => (
                    <button key={item.id} type="button" onClick={() => openCategory(item.id)}>
                      <CategoryIcon id={item.id} />
                      <span>{uiPair(language, item.pt, item.en)}</span>
                    </button>
                  ))}
                </div>
                <div>
                  {rightCategories.map((item) => (
                    <button key={item.id} type="button" onClick={() => openCategory(item.id)}>
                      <CategoryIcon id={item.id} />
                      <span>{uiPair(language, item.pt, item.en)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : view === 'category' && currentCategory ? (
            <>
              <h1>{uiPair(language, currentCategory.pt, currentCategory.en)}</h1>
              <p className="cpl-lead">{uiPair(language, "Escolha uma tarefa...", "Pick a task...")}</p>
              <div className="cpl-task-list">
                {currentCategory.tasks.map((task) => (
                  <button key={task.pt} type="button" onClick={() => openApplet(task.applet, task.tab)}>
                    <AppletIcon id={appletById(task.applet).icon} size={16} />
                    {uiPair(language, task.pt, task.en)}
                  </button>
                ))}
              </div>
              <p className="cpl-lead">{uiPair(language, "ou escolha um ícone do Painel de controle", "or pick a Control Panel icon")}</p>
              <div className={`cpl-icon-grid size-${iconSize}`}>
                {currentCategory.applets.map((id) => {
                  const item = appletById(id)
                  return (
                    <button key={id} type="button" onClick={() => openApplet(id)}>
                      <AppletIcon id={item.icon} size={iconSize === 'large' ? 48 : 32} />
                      <span>{uiPair(language, item.pt, item.en)}</span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <div className={`cpl-icon-grid classic size-${iconSize}`}>
              {classicItems.map((item) => (
                <button key={item.id} type="button" onClick={() => openApplet(item.id)}>
                  <AppletIcon id={item.icon} size={iconSize === 'large' ? 48 : iconSize === 'list' ? 16 : 32} />
                  <span>{pt && item.classicPt ? item.classicPt : uiPair(language, item.pt, item.en)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {dialog && dialog !== 'security' && (
        <div className="cpl-dialog-layer">
          <div className={`cpl-dialog window${dialog === 'apps' ? ' cpl-dialog-apps' : ''}`}>
            <div className="title-bar">
              <div className="title-bar-text">
                <AppletIcon id={appletById(dialog).icon} size={16} />
                <span>{uiPair(language, appletById(dialog).pt, appletById(dialog).en)}</span>
              </div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" onClick={() => setDialog(null)} />
              </div>
            </div>
            <div className="cpl-dialog-body">
              <AppletBody applet={dialog} date={date} onClose={() => setDialog(null)} />
            </div>
          </div>
        </div>
      )}
    </div>
  )

  function AppletBody({ applet: id, date: now, onClose }: { applet: AppletId; date: Date; onClose: () => void }) {
    const actions = (
      <div className="cpl-dialog-actions">
        <button type="button" onClick={onClose}>
          OK
        </button>
        <button type="button" onClick={onClose}>
          {uiPair(language, "Cancelar", "Cancel")}
        </button>
        <button type="button" onClick={() => void persistApp()}>
          {uiPair(language, "Aplicar", "Apply")}
        </button>
      </div>
    )
    if (id === 'sounds') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, "Volume do dispositivo", "Device volume")}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={session.settings.volume}
              onChange={(e) => {
                session.patchSettings({ volume: Number(e.target.value) })
                sounds.defaultBeep()
              }}
            />
          </label>
          <div className="field-row">
            <input
              id="panel-sounds"
              type="checkbox"
              checked={session.experience.sounds}
              onChange={(e) => session.patchExperience({ sounds: e.target.checked })}
            />
            <label htmlFor="panel-sounds">{uiPair(language, "Tocar sons do sistema", "Play system sounds")}</label>
          </div>
          {actions}
        </div>
      )
    }
    if (id === 'taskbar') {
      return (
        <div className="stack">
          <div className="field-row">
            <input
              id="panel-classic-start"
              type="checkbox"
              checked={session.settings.windowStyle === 'classic'}
              onChange={(e) => session.patchSettings({ windowStyle: e.target.checked ? 'classic' : 'xp' })}
            />
            <label htmlFor="panel-classic-start">{uiPair(language, "Menu Iniciar clássico e janelas clássicas", "Classic Start menu and classic windows")}</label>
          </div>
          {actions}
        </div>
      )
    }
    if (id === 'fonts') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, "Tamanho da fonte", "Font size")}
            <select value={session.settings.fontSize} onChange={(e) => session.patchSettings({ fontSize: e.target.value as typeof session.settings.fontSize })}>
              <option value="normal">{uiPair(language, "Normal", "Normal")}</option>
              <option value="large">{uiPair(language, "Grande", "Large")}</option>
              <option value="xlarge">{uiPair(language, "Extra grande", "Extra Large")}</option>
            </select>
          </label>
          {actions}
        </div>
      )
    }
    if (id === 'mouse') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, "Esquema do ponteiro", "Pointer scheme")}
            <select value={session.settings.cursor} onChange={(e) => session.patchSettings({ cursor: e.target.value as typeof session.settings.cursor })}>
              <option value="default">{uiPair(language, "Padrão", "Default")}</option>
              <option value="retro">{uiPair(language, "Retrô", "Retro")}</option>
              <option value="large">{uiPair(language, "Grande", "Large")}</option>
            </select>
          </label>
          {actions}
        </div>
      )
    }
    if (id === 'accessibility') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, "Tamanho da fonte", "Font size")}
            <select value={session.settings.fontSize} onChange={(e) => session.patchSettings({ fontSize: e.target.value as typeof session.settings.fontSize })}>
              <option value="normal">{uiPair(language, "Normal", "Normal")}</option>
              <option value="large">{uiPair(language, "Grande", "Large")}</option>
              <option value="xlarge">{uiPair(language, "Extra grande", "Extra Large")}</option>
            </select>
          </label>
          <label>
            {uiPair(language, "Esquema do ponteiro", "Pointer scheme")}
            <select value={session.settings.cursor} onChange={(e) => session.patchSettings({ cursor: e.target.value as typeof session.settings.cursor })}>
              <option value="default">{uiPair(language, "Padrão", "Default")}</option>
              <option value="large">{uiPair(language, "Grande", "Large")}</option>
            </select>
          </label>
          {actions}
        </div>
      )
    }
    if (id === 'regional') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, 'Idioma', 'Language')}
            <select
              value={session.settings.language}
              onChange={(e) => {
                const next = e.target.value as 'pt' | 'en' | 'es'
                session.patchSettings({ language: next })
                session.patchExperience({ language: next })
                void persistApp()
              }}
            >
              <option value="pt">Português (Brasil)</option>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </label>
          {actions}
        </div>
      )
    }
    if (id === 'datetime') {
      return (
        <div className="stack">
          <p>{now.toLocaleString(session.settings.language === 'pt' ? 'pt-BR' : 'en-US')}</p>
          <p>{uiPair(language, 'O relógio da barra de tarefas segue o horário deste computador.', 'The taskbar clock follows this computer.')}</p>
          <label>
            {t(session.settings.language, 'clockMode')}
            <select value={clock.snapshot.mode} onChange={(e) => clock.setMode(e.target.value as typeof clock.snapshot.mode)}>
              <option value="fixed">{t(session.settings.language, 'fixed')}</option>
              <option value="realtime">{t(session.settings.language, 'realtime')}</option>
              <option value="accelerated">{t(session.settings.language, 'accelerated')}</option>
            </select>
          </label>
          <label>
            {uiPair(language, "Aceleração", "Acceleration")}
            <input type="number" min={1} max={3600} value={clock.snapshot.accelerateFactor} onChange={(e) => clock.setFactor(Number(e.target.value))} />
          </label>
          <label>
            {uiPair(language, "Ano", "Year")}
            <input type="number" min={2007} max={2012} value={now.getFullYear()} onChange={(e) => clock.setDate(Number(e.target.value), now.getMonth() + 1, now.getDate())} />
          </label>
          {actions}
        </div>
      )
    }
    if (id === 'account') {
      return (
        <div className="stack">
          <img src={session.user.avatar} alt="" width={64} height={64} />
          <div className="avatar-grid">
            {AVATARS.map((avatar) => (
              <button key={avatar.id} type="button" className={session.user.avatar === avatar.src ? 'active' : ''} onClick={() => session.patchUser({ avatar: avatar.src })}>
                <img src={avatar.src} alt={avatar.label} />
              </button>
            ))}
          </div>
          <input value={session.user.name} onChange={(e) => session.patchUser({ name: e.target.value })} />
          <input value={session.user.nickname} onChange={(e) => session.patchUser({ nickname: e.target.value })} />
          <input value={session.user.location} onChange={(e) => session.patchUser({ location: e.target.value })} />
          {actions}
        </div>
      )
    }
    if (id === 'apps') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Programas instalados neste computador:", "Programs installed on this computer:")}</p>
          <ul>
            {installedApps().map((app) => (
              <li key={app.id}>{t(session.settings.language, app.nameKey)}</li>
            ))}
          </ul>
          <p>{uiPair(language, "Programas Windows instalados pelo usuário:", "Windows programs installed by the user:")}</p>
          <ul>
            {winePrograms.length === 0 && (
              <li>{uiPair(language, "Nenhum programa Windows instalado.", "No Windows programs installed.")}</li>
            )}
            {winePrograms.map((program) => (
              <li key={program.id}>
                {program.name}{' '}
                <button
                  type="button"
                  onClick={() => {
                    launchApp('wine', { uninstallId: program.id, title: program.name })
                  }}
                >
                  {uiPair(language, "Remover", "Remove")}
                </button>
              </li>
            ))}
          </ul>
          {actions}
        </div>
      )
    }
    if (id === 'internet' || id === 'network' || id === 'netsetup' || id === 'wireless' || id === 'modem') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, "Velocidade da conexão", "Connection speed")}
            <select value={session.experience.internetSpeed} onChange={(e) => session.patchExperience({ internetSpeed: e.target.value as typeof session.experience.internetSpeed })}>
              <option value="dialup">{uiPair(language, "Discada", "Dial-up")}</option>
              <option value="256">256 Kbps</option>
              <option value="512">512 Kbps</option>
              <option value="1m">1 Mbps</option>
              <option value="5m">5 Mbps</option>
              <option value="10m">10 Mbps</option>
              <option value="instant">{uiPair(language, "Instantânea", "Instant")}</option>
            </select>
          </label>
          <label>
            {uiPair(language, "Modelo do navegador", "Browser model")}
            <select value={session.experience.browserModel ?? 'auto'} onChange={(e) => session.patchExperience({ browserModel: e.target.value as typeof session.experience.browserModel })}>
              <option value="auto">{uiPair(language, "Automático da data", "Automatic for the date")}</option>
              <option value="mosaic">Mosaico · NCSA Mosaic</option>
              <option value="netscape4">Navegante 4 · Netscape Navigator 4</option>
              <option value="ie5">Navegador 5 · Internet Explorer 5</option>
              <option value="ie6">Navegador 6 · Internet Explorer 6</option>
              <option value="ie7">Navegador 7 · Internet Explorer 7</option>
              <option value="firefox2">Raposa 2 · Mozilla Firefox 2</option>
              <option value="opera9">Opera 9 · Opera 9</option>
              <option value="firefox3">Raposa 3 · Mozilla Firefox 3</option>
              <option value="ie8">Navegador 8 · Internet Explorer 8</option>
              <option value="ie9">Navegador 9 · Internet Explorer 9</option>
            </select>
          </label>
          <div className="field-row">
            <input id="panel-modern-web" type="checkbox" checked={Boolean(session.experience.allowModernWeb)} onChange={(e) => session.patchExperience({ allowModernWeb: e.target.checked })} />
            <label htmlFor="panel-modern-web">{uiPair(language, "Autorizar sites atuais no Internet Explorer", "Allow current sites in Internet Explorer")}</label>
          </div>
          <div className="field-row">
            <input id="panel-browser-bar" type="checkbox" checked={Boolean(session.experience.showBrowserBar)} onChange={(e) => session.patchExperience({ showBrowserBar: e.target.checked })} />
            <label htmlFor="panel-browser-bar">{uiPair(language, "Mostrar barra de modelos e data no navegador", "Show model and date bar in the browser")}</label>
          </div>
          {actions}
        </div>
      )
    }
    if (id === 'privacy') {
      return (
        <div className="stack">
          <button
            type="button"
            onClick={() => {
              void exportBackup().then((backup) => {
                const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = 'time-machine-backup.json'
                a.click()
                URL.revokeObjectURL(url)
              })
            }}
          >
            {uiPair(language, "Exportar dados", "Export data")}
          </button>
          <input
            type="file"
            accept="application/json"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              void file.text().then((text) => importBackup(JSON.parse(text) as Awaited<ReturnType<typeof exportBackup>>))
            }}
          />
          <button type="button" onClick={() => void persistApp()}>
            {uiPair(language, "Salvar agora", "Save now")}
          </button>
          <button type="button" onClick={() => void wipeAccount()}>
            {uiPair(language, "Excluir conta local", "Delete local account")}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'system') {
      return (
        <div className="stack">
          <p>{osVersionLabel(session.settings.os, clock.currentDateString())}</p>
          <p>{uiPair(language, "A simulação web permanece isolada no navegador.", "The web simulation stays isolated in the browser.")}</p>
          <button
            type="button"
            disabled={session.settings.os === 'retro-xp' && !isRetro7Available(clock.currentDateString())}
            onClick={() =>
              session.patchSettings({
                os: session.settings.os === 'retro-xp' ? 'retro-7' : 'retro-xp',
                themeId: session.settings.os === 'retro-xp' ? 'seven-ceu' : 'xp-aurora',
                wallpaperId: session.settings.wallpaperId,
                windowColor: session.settings.os === 'retro-xp' ? '#6ca6d4' : '#0054e3',
              })
            }
          >
            {uiPair(language, "Alternar para", "Switch to")} {session.settings.os === 'retro-xp' ? 'Retro 7' : 'Retro XP'}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'inventory') {
      return (
        <div className="stack inventory">
          <p>{uiPair(language, "Inventário de preservação.", "Preservation inventory.")}</p>
          {APP_CORRESPONDENCE.map((item) => (
            <p key={item.appId}>
              <strong>{item.localName}</strong> — {item.historicalName}. {item.role}
            </p>
          ))}
          {RESOURCE_INVENTORY.map((item) => (
            <article key={item.id}>
              <strong>{item.resource}</strong>
              <p>
                {item.origin} · {item.version} · {item.historicalDate} · {item.license}
              </p>
            </article>
          ))}
          {RESEARCH_SOURCES.map((item) => (
            <p key={item.url}>
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.title}
              </a>
            </p>
          ))}
          {actions}
        </div>
      )
    }
    if (id === 'hardware') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Assistente para adicionar hardware", "Add Hardware Wizard")}</p>
          <p>
            {hardwareScan === 'done'
              ? uiPair(language, "Nenhum hardware novo foi encontrado. Os dispositivos deste computador já estão instalados.", "No new hardware was found. The devices on this computer are already installed.")
              : uiPair(language, "O Windows procurará hardware novo conectado a este computador.", "Windows will search for new hardware connected to this computer.")}
          </p>
          <button type="button" onClick={() => setHardwareScan('done')}>
            {uiPair(language, "Avançar >", "Next >")}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'updates') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Como você deseja que as atualizações sejam instaladas?", "How do you want updates to be installed?")}</p>
          {(
            [
              ['auto', uiPair(language, "Automático (recomendado)", "Automatic (recommended)")],
              ['download', uiPair(language, "Baixar atualizações, mas deixar-me escolher quando instalá-las", "Download updates for me, but let me choose when to install them")],
              ['notify', uiPair(language, "Notificar-me, mas não baixá-las nem instalá-las automaticamente", "Notify me but don’t automatically download or install them")],
              ['off', uiPair(language, "Desativar atualizações automáticas", "Turn off Automatic Updates")],
            ] as const
          ).map(([value, label]) => (
            <div key={value} className="field-row">
              <input id={`updates-${value}`} type="radio" name="updates-mode" checked={updatesMode === value} onChange={() => setUpdatesMode(value)} />
              <label htmlFor={`updates-${value}`}>{label}</label>
            </div>
          ))}
          {actions}
        </div>
      )
    }
    if (id === 'security') {
      return (
        <div className="stack">
          <p>
            <strong>{uiPair(language, "Firewall", "Firewall")}:</strong> {firewallOn ? (uiPair(language, "ATIVADO", "ON")) : uiPair(language, "DESATIVADO", "OFF")}
          </p>
          <p>
            <strong>{uiPair(language, "Atualizações automáticas", "Automatic Updates")}:</strong>{' '}
            {updatesMode === 'off' ? (uiPair(language, "DESATIVADAS", "OFF")) : uiPair(language, "ATIVADAS", "ON")}
          </p>
          <p>
            <strong>{uiPair(language, "Proteção contra vírus", "Virus protection")}:</strong> {uiPair(language, "NÃO ENCONTRADA", "NOT FOUND")}
          </p>
          <button type="button" onClick={() => setDialog('firewall')}>
            {uiPair(language, "Firewall do Windows", "Windows Firewall")}
          </button>
          <button type="button" onClick={() => setDialog('updates')}>
            {uiPair(language, "Atualizações automáticas", "Automatic Updates")}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'game') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Controladores de jogo instalados:", "Installed game controllers:")}</p>
          <div className="cpl-listbox">{uiPair(language, "Nenhum controlador de jogo está conectado.", "No game controller is connected.")}</div>
          <button type="button" disabled>
            {uiPair(language, "Propriedades", "Properties")}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'speech') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Conversão de texto em fala", "Text to speech")}</p>
          <label>
            {uiPair(language, "Seleção de voz", "Voice selection")}
            <select defaultValue="none">
              <option value="none">{uiPair(language, "Nenhum mecanismo de fala instalado", "No speech engine installed")}</option>
            </select>
          </label>
          <label>
            {uiPair(language, "Velocidade da voz", "Voice speed")}
            <input type="range" min={0} max={10} defaultValue={5} disabled />
          </label>
          {actions}
        </div>
      )
    }
    if (id === 'admin') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Ferramentas administrativas:", "Administrative tools:")}</p>
          <button type="button" onClick={() => launchApp('prompt')}>
            {uiPair(language, "Prompt de comando", "Command Prompt")}
          </button>
          <button type="button" onClick={() => launchApp('explorer', { folderId: 'computer' })}>
            {uiPair(language, "Gerenciamento do computador", "Computer Management")}
          </button>
          <button type="button" onClick={() => launchApp('explorer', { folderId: 'computer' })}>
            {uiPair(language, "Serviços", "Services")}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'firewall') {
      return (
        <div className="stack">
          <p>{uiPair(language, "O Firewall do Windows ajuda a proteger o computador.", "Windows Firewall helps protect your computer.")}</p>
          <div className="field-row">
            <input id="firewall-on" type="radio" name="firewall" checked={firewallOn} onChange={() => setFirewallOn(true)} />
            <label htmlFor="firewall-on">{uiPair(language, "Ativado (recomendado)", "On (recommended)")}</label>
          </div>
          <div className="field-row">
            <input id="firewall-off" type="radio" name="firewall" checked={!firewallOn} onChange={() => setFirewallOn(false)} />
            <label htmlFor="firewall-off">{uiPair(language, "Desativado (não recomendado)", "Off (not recommended)")}</label>
          </div>
          {actions}
        </div>
      )
    }
    if (id === 'printers') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Impressoras e aparelhos de fax", "Printers and Faxes")}</p>
          <div className="cpl-listbox">
            {printers.length === 0 ? (uiPair(language, "Nenhuma impressora instalada.", "No printer is installed.")) : printers.map((name) => <div key={name}>{name}</div>)}
          </div>
          <label>
            {uiPair(language, "Adicionar uma impressora", "Add a printer")}
            <input value={printerDraft} onChange={(e) => setPrinterDraft(e.target.value)} />
          </label>
          <button
            type="button"
            onClick={() => {
              const name = printerDraft.trim()
              if (!name) return
              setPrinters((current) => [...current, name])
              setPrinterDraft('')
            }}
          >
            {uiPair(language, "Adicionar impressora", "Add printer")}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'power') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, "Esquemas de energia", "Power schemes")}
            <select value={powerScheme} onChange={(e) => setPowerScheme(e.target.value)}>
              <option value="home">{uiPair(language, "Casa/escritório", "Home/Office Desk")}</option>
              <option value="portable">{uiPair(language, "Portátil/laptop", "Portable/Laptop")}</option>
              <option value="presentation">{uiPair(language, "Apresentação", "Presentation")}</option>
              <option value="always">{uiPair(language, "Sempre ligado", "Always On")}</option>
              <option value="minimal">{uiPair(language, "Gerenciamento mínimo de energia", "Minimal Power Management")}</option>
              <option value="max">{uiPair(language, "Bateria máxima", "Max Battery")}</option>
            </select>
          </label>
          {actions}
        </div>
      )
    }
    if (id === 'folder') {
      return (
        <div className="stack">
          <div className="field-row">
            <input id="folder-hide" type="checkbox" checked={hideProtected} onChange={(e) => setHideProtected(e.target.checked)} />
            <label htmlFor="folder-hide">{uiPair(language, "Ocultar arquivos protegidos do sistema operacional", "Hide protected operating system files")}</label>
          </div>
          <div className="field-row">
            <input id="folder-click" type="checkbox" checked={singleClick} onChange={(e) => setSingleClick(e.target.checked)} />
            <label htmlFor="folder-click">{uiPair(language, "Clicar uma vez para abrir um item", "Single-click to open an item")}</label>
          </div>
          <p>{uiPair(language, "As pastas abrem com um clique duplo, a menos que o clique único esteja marcado.", "Folders open with a double-click unless single-click is selected.")}</p>
          {actions}
        </div>
      )
    }
    if (id === 'scanners') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Scanners e câmeras", "Scanners and Cameras")}</p>
          <div className="cpl-listbox">{uiPair(language, "Nenhum scanner ou câmera instalado.", "No scanner or camera is installed.")}</div>
          {actions}
        </div>
      )
    }
    if (id === 'tasks') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Tarefas agendadas", "Scheduled Tasks")}</p>
          <div className="cpl-listbox">
            {scheduled.length === 0 ? (uiPair(language, "Nenhuma tarefa agendada.", "No scheduled tasks.")) : scheduled.map((name) => <div key={name}>{name}</div>)}
          </div>
          <label>
            {uiPair(language, "Adicionar tarefa agendada", "Add Scheduled Task")}
            <input value={taskDraft} onChange={(e) => setTaskDraft(e.target.value)} />
          </label>
          <button
            type="button"
            onClick={() => {
              const name = taskDraft.trim()
              if (!name) return
              setScheduled((current) => [...current, name])
              setTaskDraft('')
            }}
          >
            {uiPair(language, "Adicionar", "Add")}
          </button>
          {actions}
        </div>
      )
    }
    if (id === 'keyboard') {
      return (
        <div className="stack">
          <label>
            {uiPair(language, "Intervalo de repetição", "Repeat delay")}
            <input type="range" min={0} max={3} value={keyDelay} onChange={(e) => setKeyDelay(Number(e.target.value))} />
          </label>
          <label>
            {uiPair(language, "Taxa de repetição", "Repeat rate")}
            <input type="range" min={0} max={31} value={keyRate} onChange={(e) => setKeyRate(Number(e.target.value))} />
          </label>
          <p>{uiPair(language, "O teclado usa o layout Português (Brasil) ABNT2.", "The keyboard uses the Portuguese (Brazil) ABNT2 layout.")}</p>
          {actions}
        </div>
      )
    }
    if (id === 'cardspace') {
      return (
        <div className="stack">
          <p>{uiPair(language, "Windows CardSpace", "Windows CardSpace")}</p>
          <div className="cpl-listbox">
            {cards.length === 0 ? (uiPair(language, "Nenhum cartão de identificação foi criado.", "No identity card has been created.")) : cards.map((name) => <div key={name}>{name}</div>)}
          </div>
          <label>
            {uiPair(language, "Adicionar um cartão", "Add a card")}
            <input value={cardDraft} onChange={(e) => setCardDraft(e.target.value)} />
          </label>
          <button
            type="button"
            onClick={() => {
              const name = cardDraft.trim()
              if (!name) return
              setCards((current) => [...current, name])
              setCardDraft('')
            }}
          >
            {uiPair(language, "Criar cartão pessoal", "Create a personal card")}
          </button>
          {actions}
        </div>
      )
    }
    return (
      <div className="stack">
        <p>{uiPair(language, "Esta opção está disponível neste computador.", "This option is available on this computer.")}</p>
        {actions}
      </div>
    )
  }
}
