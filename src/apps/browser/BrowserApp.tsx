import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { internetDelayMs } from '../../shared/net'
import { browserChoiceLabel } from '../../os/historical/catalog'
import {
  availableBrowserModels,
  browserModelLabel,
  resolveBrowserModel,
  type BrowserModelId,
} from './models'
import { persistApp } from '../../data/persist'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import type { AppLaunchContext } from '../types'
import { MenuBar, type MenuItem } from '../../os/menus/MenuBar'
import { launchApp } from '../launch'
import { useWindows } from '../../os/window-manager/store'
import { useVfs } from '../../os/vfs/store'
import { sounds } from '../../shared/audio'
import {
  isModernUrl,
  normalizeAddress,
  normalizeModernAddress,
  queryFromUrl,
} from './archive'
import { useBrowserLibrary, type FavoriteItem } from './library'
import { FavoritesTree } from './FavoritesTree'
import { FavoriteIcon } from './FavoriteIcon'
import { folderFavorites, personalLinkFavorites, rootFavorites } from './systemFavorites'
import { pageTitle } from './pageTitle'
import { doneStatus, errorWindowTitle, locatingStatus } from './ieStatus'
import { TabPage, type BrowserTab } from './TabPage'
import { ensureDownloadsFolder, looksLikeDownloadableFile } from '../../os/vfs/downloads'
import { useDownloads } from '../../os/vfs/downloadJobs'
import { openVfsFile } from '../../os/vfs/openFile'
import { formatBytes } from '../../shared/format'

type ExplorerBar = 'none' | 'search' | 'favorites' | 'history' | 'downloads'
type DialogKind = 'none' | 'open' | 'favorite' | 'organize' | 'find' | 'source' | 'download' | 'diagnose'

function makeTab(url: string): BrowserTab {
  return {
    id: `tab_${Math.random().toString(36).slice(2, 8)}`,
    url,
    draft: url,
    history: [url],
    index: 0,
    query: queryFromUrl(url) || '',
    loading: true,
    pendingUrl: url,
    remoteMode: 'archive',
    reloadKey: 0,
    title: pageTitle(url),
    awaiting: true,
    failed: false,
  }
}

function ToolButton({
  icon,
  label,
  disabled,
  onClick,
  skin,
}: {
  icon: string
  label?: string
  disabled?: boolean
  onClick: () => void
  skin: ReturnType<typeof resolveBrowserModel>['skin']
}) {
  return (
    <button
      type="button"
      className="ie-tool"
      disabled={disabled}
      onClick={() => {
        sounds.browserClick(skin)
        onClick()
      }}
      title={label}
    >
      <img src={icon} width={24} height={24} alt="" />
      {label ? <span>{label}</span> : null}
    </button>
  )
}

export function BrowserApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const speed = useSession((s) => s.experience.internetSpeed)
  const allowModernWeb = useSession((s) => Boolean(s.experience.allowModernWeb))
  const showBrowserBar = useSession((s) => Boolean(s.experience.showBrowserBar))
  const requestedModel = useSession((s) => s.experience.browserModel ?? 'auto')
  const patchExperience = useSession((s) => s.patchExperience)
  const os = useSession((s) => s.settings.os)
  const language = useSession((s) => s.settings.language)
  const date = useClock((s) => s.currentDateString())
  const favorites = useBrowserLibrary((s) => s.favorites)
  const historyItems = useBrowserLibrary((s) => s.history)
  const homePage = useBrowserLibrary((s) => s.homePage)
  const loadLibrary = useBrowserLibrary((s) => s.load)
  const addFavorite = useBrowserLibrary((s) => s.addFavorite)
  const renameFavorite = useBrowserLibrary((s) => s.renameFavorite)
  const removeFavorite = useBrowserLibrary((s) => s.removeFavorite)
  const addHistory = useBrowserLibrary((s) => s.addHistory)
  const clearHistory = useBrowserLibrary((s) => s.clearHistory)
  const setHomePage = useBrowserLibrary((s) => s.setHomePage)
  const home = homePage
  const startUrl = payload.url ? normalizeAddress(payload.url) : home
  const startMode = payload.mode === 'modern' ? 'modern' : 'archive'
  const [tabs, setTabs] = useState<BrowserTab[]>([{ ...makeTab(startUrl), remoteMode: startMode }])
  const activeId = tabs[0].id
  const [progress, setProgress] = useState(8)
  const [archiveDate, setArchiveDate] = useState(date)
  const [explorer, setExplorer] = useState<ExplorerBar>('none')
  const [dialog, setDialog] = useState<DialogKind>('none')
  const [dialogText, setDialogText] = useState('')
  const [favoriteName, setFavoriteName] = useState('')
  const [organizeId, setOrganizeId] = useState<string | null>(null)
  const [favoriteMenuAt, setFavoriteMenuAt] = useState<{ x: number; y: number; item: FavoriteItem } | null>(null)
  const [showStatus, setShowStatus] = useState(true)
  const [showLinks, setShowLinks] = useState(true)
  const [showToolbar, setShowToolbar] = useState(true)
  const [addressOpen, setAddressOpen] = useState(false)
  const [hoverUrl, setHoverUrl] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [downloadNote, setDownloadNote] = useState('')
  const [downloadFolder, setDownloadFolder] = useState('downloads')
  const downloadJobs = useDownloads((s) => s.jobs)
  const downloadHistory = useDownloads((s) => s.history)
  const pauseDownload = useDownloads((s) => s.pause)
  const resumeDownload = useDownloads((s) => s.resume)
  const cancelDownload = useDownloads((s) => s.cancel)
  const loadDownloads = useDownloads((s) => s.load)
  const timers = useRef<Record<string, number>>({})
  const tabsRef = useRef(tabs)
  const root = useRef<HTMLDivElement>(null)
  tabsRef.current = tabs
  const active = tabs.find((tab) => tab.id === activeId) ?? tabs[0]
  const model = resolveBrowserModel(requestedModel, os, date)
  const version = requestedModel === 'auto' ? browserChoiceLabel(os, date) : browserModelLabel(model)
  const models = availableBrowserModels(os, date)
  const focused = useWindows((s) => s.windows.filter((win) => !win.minimized).sort((a, b) => b.z - a.z)[0]?.id === windowId)

  useEffect(() => {
    void loadLibrary()
  }, [loadLibrary])

  useEffect(() => {
    if (!favoriteMenuAt) return
    const close = () => setFavoriteMenuAt(null)
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [favoriteMenuAt])

  useEffect(() => {
    ensureDownloadsFolder(date)
    void loadDownloads()
  }, [date, loadDownloads])

  const patchTab = useCallback((tabId: string, patch: Partial<BrowserTab>) => {
    setTabs((prev) => prev.map((tab) => (tab.id === tabId ? { ...tab, ...patch } : tab)))
  }, [])

  const finishTab = useCallback((tabId: string) => {
    const current = tabsRef.current.find((tab) => tab.id === tabId)
    if (!current || !current.loading || current.awaiting) return
    tabsRef.current = tabsRef.current.map((tab) =>
      tab.id === tabId ? { ...tab, loading: false, pendingUrl: tab.url } : tab,
    )
    setTabs(tabsRef.current)
    if (tabId === activeId) {
      sounds.pageDone()
      setProgress(100)
    }
  }, [activeId])

  const saveInternetFile = useCallback(
    (raw: string) => {
      setDownloadError('')
      try {
        const job = useDownloads.getState().begin(raw, date, downloadFolder)
        launchApp('download', { jobId: job.id, title: job.name })
        setDialog('none')
        setDownloadNote('')
      } catch (error) {
        setDownloadError(error instanceof Error ? error.message : 'Não foi possível baixar esse arquivo.')
        setDialogText(raw)
        setDialog('download')
      }
    },
    [date, downloadFolder],
  )

  const goTab = useCallback(
    (tabId: string, raw: string, mode: 'auto' | 'modern' = 'auto', replace = false) => {
      if (typeof raw !== 'string') return
      const current = tabs.find((tab) => tab.id === tabId)
      const preview = allowModernWeb ? normalizeModernAddress(raw) : normalizeAddress(raw)
      const wantModern = mode === 'modern' || Boolean(allowModernWeb && (current?.remoteMode === 'modern' || isModernUrl(preview)))
      const next = wantModern ? normalizeModernAddress(raw) : normalizeAddress(raw)
      if (looksLikeDownloadableFile(next)) {
        void saveInternetFile(next)
        return
      }
      sounds.browserClick(model.skin)
      sounds.navigation()
      if (speed === 'dialup') sounds.dialup()
      window.clearTimeout(timers.current[tabId])
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== tabId) return tab
          const stayModern = wantModern && isModernUrl(next)
          return { ...tab, loading: true, awaiting: true, failed: false, pendingUrl: next, draft: next, remoteMode: stayModern ? 'modern' : tab.remoteMode }
        }),
      )
      if (tabId === activeId) setProgress(8)
      timers.current[tabId] = window.setTimeout(() => {
        setTabs((prev) =>
          prev.map((tab) => {
            if (tab.id !== tabId) return tab
            const stayModern = wantModern && isModernUrl(next)
            const same = tab.url === next && tab.history[tab.index] === next
            const history = replace || same ? tab.history : [...tab.history.slice(0, tab.index + 1), next]
            const index = replace || same ? tab.index : history.length - 1
            return {
              ...tab,
              url: next,
              draft: next,
              history,
              index,
              query: queryFromUrl(next) ?? tab.query,
              remoteMode: stayModern ? 'modern' : 'archive',
              title: pageTitle(next),
              loading: true,
              awaiting: false,
              failed: false,
              pendingUrl: next,
              reloadKey: tab.reloadKey + 1,
            }
          }),
        )
        addHistory(pageTitle(next), next, date)
        if (isModernUrl(next) && mode !== 'modern' && !allowModernWeb) sounds.popupBlocked()
      }, internetDelayMs(speed))
    },
    [activeId, addHistory, allowModernWeb, date, model.skin, saveInternetFile, speed, tabs],
  )

  const go = (raw: string, mode: 'auto' | 'modern' = 'auto') => goTab(active.id, raw, mode)

  const openWindow = (url = home) => {
    launchApp('browser', url === home ? {} : { url })
  }

  const closeTab = () => {
    useWindows.getState().close(windowId)
  }

  const stopTab = () => {
    window.clearTimeout(timers.current[active.id])
    patchTab(active.id, { loading: false, pendingUrl: active.url, draft: active.url })
    setProgress(0)
  }

  const travel = (delta: number) => {
    const nextIndex = active.index + delta
    const next = active.history[nextIndex]
    if (!next) return
    patchTab(active.id, { index: nextIndex, url: next, draft: next, query: queryFromUrl(next) ?? active.query, title: pageTitle(next), loading: true, awaiting: false, failed: false, pendingUrl: next })
    setProgress(8)
    window.clearTimeout(timers.current[active.id])
    timers.current[active.id] = window.setTimeout(() => finishTab(active.id), internetDelayMs(speed))
  }

  useEffect(() => {
    setTitle(active.loading ? active.pendingUrl : active.failed ? errorWindowTitle(language, model.name) : active.title)
  }, [active.failed, active.loading, active.pendingUrl, active.title, language, model.name, setTitle])

  useEffect(() => {
    if (!active.loading) return
    const started = performance.now()
    const delay = Math.max(internetDelayMs(speed), 1)
    let frame = 0
    const tick = () => {
      const ratio = Math.min(0.92, (performance.now() - started) / Math.max(delay * 3, 800))
      setProgress(Math.max(8, Math.round(ratio * 100)))
      if (ratio < 0.92) frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [active.loading, active.id, speed])

  useEffect(() => {
    if (payload.url && normalizeAddress(payload.url) !== active.url) go(payload.url, payload.mode === 'modern' ? 'modern' : 'auto')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload.url])

  useEffect(() => {
    const first = tabs[0]
    if (first?.loading) goTab(first.id, first.url, payload.mode === 'modern' ? 'modern' : 'auto')
    return () => {
      Object.values(timers.current).forEach((timer) => window.clearTimeout(timer))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setModernWeb = (value: boolean) => {
    patchExperience({ allowModernWeb: value })
    if (!value) sounds.popupBlocked()
    else sounds.information()
    void persistApp()
  }

  const setBrowserModel = (value: BrowserModelId) => {
    sounds.browserClick(model.skin)
    patchExperience({ browserModel: value })
    void persistApp()
  }

  const setShowBrowserBar = (value: boolean) => {
    patchExperience({ showBrowserBar: value })
    void persistApp()
  }

  const runSearch = (value: string) => {
    const next = value.trim()
    if (!next) return
    patchTab(active.id, { query: next })
    go(`http://google.local/search?q=${encodeURIComponent(next)}`)
  }

  const addCurrentFavorite = () => {
    setFavoriteName(active.title)
    setDialog('favorite')
  }

  const savePage = () => {
    if (looksLikeDownloadableFile(active.url)) {
      void saveInternetFile(active.url)
      return
    }
    const blob = new Blob([`${active.title}\n${active.url}\n`], { type: 'text/plain' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${active.title.replace(/[^\w.-]+/g, '_') || 'pagina'}.txt`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const findOnPage = () => {
    const text = dialogText.trim()
    if (!text) return
    const page = root.current?.querySelector('.nav-page:not(.nav-page-hidden)')
    const found = (window as Window & { find?: (value: string) => boolean }).find?.(text)
    if (!found && page) window.alert('Texto não encontrado nesta página.')
  }

  useEffect(() => {
    if (!focused) return
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      const ctrl = event.ctrlKey || event.metaKey
      if (ctrl && key === 'n') {
        event.preventDefault()
        launchApp('browser')
      } else if (ctrl && key === 'w') {
        event.preventDefault()
        closeTab()
      } else if (ctrl && key === 'd') {
        event.preventDefault()
        addCurrentFavorite()
      } else if (ctrl && key === 'b') {
        event.preventDefault()
        setDialog('organize')
      } else if (ctrl && key === 'i') {
        event.preventDefault()
        setExplorer((value) => (value === 'favorites' ? 'none' : 'favorites'))
      } else if (ctrl && key === 'h') {
        event.preventDefault()
        setExplorer((value) => (value === 'history' ? 'none' : 'history'))
      } else if (ctrl && key === 'e') {
        event.preventDefault()
        setExplorer((value) => (value === 'search' ? 'none' : 'search'))
      } else if (ctrl && key === 'f') {
        event.preventDefault()
        setDialog('find')
      } else if (ctrl && (key === 'o' || key === 'l')) {
        event.preventDefault()
        if (key === 'l') root.current?.querySelector<HTMLInputElement>('.nav-address')?.select()
        else {
          setDialogText(active.url)
          setDialog('open')
        }
      } else if (ctrl && key === 'p') {
        event.preventDefault()
        window.print()
      } else if (ctrl && key === 's') {
        event.preventDefault()
        savePage()
      } else if (ctrl && key === 'r') {
        event.preventDefault()
        go(active.url)
      } else if (event.altKey && event.key === 'ArrowLeft') {
        event.preventDefault()
        travel(-1)
      } else if (event.altKey && event.key === 'ArrowRight') {
        event.preventDefault()
        travel(1)
      } else if (event.altKey && key === 'd') {
        event.preventDefault()
        root.current?.querySelector<HTMLInputElement>('.nav-address')?.select()
      } else if (event.key === 'F5') {
        event.preventDefault()
        go(active.url)
      } else if (event.key === 'F4') {
        event.preventDefault()
        setAddressOpen((value) => !value)
      } else if (event.key === 'F11') {
        event.preventDefault()
        const desktop = document.querySelector('.desktop')?.getBoundingClientRect()
        if (desktop) useWindows.getState().toggleMax(windowId, { x: 0, y: 0, width: desktop.width, height: desktop.height })
      } else if (event.key === 'Escape') {
        if (active.loading) stopTab()
        setDialog('none')
        setAddressOpen(false)
      } else if (ctrl && event.key === 'Enter') {
        const value = active.draft.trim()
        if (value && !value.includes('.') && !value.includes(' ')) {
          event.preventDefault()
          go(`www.${value}.com`)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const openFavorite = (url: string, newWindow = false) => {
    if (!url) return
    if (newWindow) openWindow(url)
    else go(url)
  }

  const favoriteMenuItems = (items: FavoriteItem[]): MenuItem[] =>
    items.map((item) =>
      item.kind === 'folder'
        ? { label: item.title, children: favoriteMenuItems(folderFavorites(favorites, item.id)) }
        : { label: item.title, onClick: () => go(item.url) },
    )

  const favoriteMenu = useMemo(
    () => [
      { label: 'Adicionar a Favoritos...', onClick: addCurrentFavorite },
      { label: 'Organizar Favoritos...', onClick: () => setDialog('organize') },
      { label: '', separator: true },
      ...favoriteMenuItems(rootFavorites(favorites)),
    ],
    // go changes every render; favorites and active page are the useful deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [favorites, active.title, active.url],
  )

  const statusText = downloadNote || hoverUrl || (active.loading ? locatingStatus(language, active.pendingUrl) : doneStatus(language))

  return (
    <div className={`nav ie-window skin-${model.skin} ${active.loading ? 'ie-loading' : ''}`} ref={root}>
      {showBrowserBar && (
        <div className="ie-modelbar">
          <label>
            Navegador
            <select value={requestedModel} onChange={(event) => setBrowserModel(event.target.value as BrowserModelId)}>
              <option value="auto">Automático da data</option>
              {models.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.historicalName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Data
            <input
              type="date"
              min="1995-01-01"
              max={date}
              value={archiveDate}
              onChange={(event) => {
                sounds.browserClick(model.skin)
                setArchiveDate(event.target.value || date)
              }}
            />
          </label>
          <span>{version}</span>
          <label className="ie-modelbar-toggle">
            <input id={`browser-show-bar-${windowId}`} type="checkbox" checked={showBrowserBar} onChange={(event) => setShowBrowserBar(event.target.checked)} />
            Mostrar barra
          </label>
        </div>
      )}
      <MenuBar
        menus={[
          {
            label: 'Arquivo',
            items: [
              { label: 'Nova janela', onClick: () => launchApp('browser') },
              { label: 'Abrir no Navegador atual', onClick: () => launchApp('live-browser', isModernUrl(active.url) ? { url: active.url } : {}) },
              { label: 'Abrir...', onClick: () => { setDialogText(active.url); setDialog('open') } },
              { label: 'Salvar como...', onClick: savePage },
              { label: 'Baixar arquivo...', onClick: () => { setDownloadError(''); setDialogText(looksLikeDownloadableFile(active.url) ? active.url : 'https://'); setDialog('download') } },
              { label: 'Downloads', onClick: () => setExplorer((value) => (value === 'downloads' ? 'none' : 'downloads')) },
              { label: 'Imprimir...', onClick: () => window.print() },
              { label: 'Fechar', onClick: () => closeTab() },
            ],
          },
          {
            label: 'Editar',
            items: [
              { label: 'Selecionar endereço', onClick: () => root.current?.querySelector<HTMLInputElement>('.nav-address')?.select() },
              { label: 'Localizar nesta página...', onClick: () => setDialog('find') },
            ],
          },
          {
            label: 'Exibir',
            items: [
              { label: showToolbar ? 'Ocultar barra de ferramentas' : 'Mostrar barra de ferramentas', onClick: () => setShowToolbar((value) => !value) },
              { label: showLinks ? 'Ocultar barra de links' : 'Mostrar barra de links', onClick: () => setShowLinks((value) => !value) },
              { label: showStatus ? 'Ocultar barra de status' : 'Mostrar barra de status', onClick: () => setShowStatus((value) => !value) },
              { label: explorer === 'search' ? 'Ocultar pesquisa' : 'Barra do Explorer: Pesquisar', onClick: () => setExplorer((value) => (value === 'search' ? 'none' : 'search')) },
              { label: explorer === 'favorites' ? 'Ocultar favoritos' : 'Barra do Explorer: Favoritos', onClick: () => setExplorer((value) => (value === 'favorites' ? 'none' : 'favorites')) },
              { label: explorer === 'history' ? 'Ocultar histórico' : 'Barra do Explorer: Histórico', onClick: () => setExplorer((value) => (value === 'history' ? 'none' : 'history')) },
              { label: explorer === 'downloads' ? 'Ocultar downloads' : 'Barra do Explorer: Downloads', onClick: () => setExplorer((value) => (value === 'downloads' ? 'none' : 'downloads')) },
              { label: 'Voltar', onClick: () => travel(-1), disabled: active.index === 0 },
              { label: 'Avançar', onClick: () => travel(1), disabled: active.index >= active.history.length - 1 },
              { label: 'Parar', onClick: stopTab },
              { label: 'Atualizar', onClick: () => go(active.url) },
              { label: 'Página inicial', onClick: () => go(home) },
              { label: 'Usar a página atual como inicial', onClick: () => setHomePage(active.url) },
              { label: 'Código-fonte', onClick: () => setDialog('source') },
              { label: 'Tela inteira', onClick: () => {
                const desktop = document.querySelector('.desktop')?.getBoundingClientRect()
                if (desktop) useWindows.getState().toggleMax(windowId, { x: 0, y: 0, width: desktop.width, height: desktop.height })
              } },
              {
                label: showBrowserBar ? 'Ocultar barra de modelos' : 'Mostrar barra de modelos',
                onClick: () => setShowBrowserBar(!showBrowserBar),
              },
            ],
          },
          { label: 'Favoritos', items: favoriteMenu },
          {
            label: 'Ferramentas',
            items: [
              { label: allowModernWeb ? 'Bloquear sites atuais' : 'Autorizar sites atuais', onClick: () => setModernWeb(!allowModernWeb) },
              { label: 'Abrir no Navegador atual', onClick: () => launchApp('live-browser', isModernUrl(active.url) ? { url: active.url } : {}) },
              { label: 'Diagnosticar Problemas de Conexão...', onClick: () => setDialog('diagnose') },
              { label: 'Limpar histórico', onClick: clearHistory },
              { label: 'Opções da Internet', onClick: () => launchApp('control-panel', { section: 'network' }) },
            ],
          },
          {
            label: 'Ajuda',
            items: [{ label: `Sobre o ${model.name}`, onClick: () => window.alert(`${version}\nAtalhos: Ctrl+N nova janela, Ctrl+D favorito, Ctrl+I favoritos, Ctrl+H histórico.`) }],
          },
        ]}
      />
      {showToolbar && (
        <div className="ie-toolbar">
          <ToolButton skin={model.skin} icon="/icons/xp/back.png" label="Voltar" disabled={active.index === 0} onClick={() => travel(-1)} />
          <ToolButton skin={model.skin} icon="/icons/xp/forward.png" disabled={active.index >= active.history.length - 1} onClick={() => travel(1)} />
          <ToolButton skin={model.skin} icon="/icons/xp/ie-stop.png" onClick={stopTab} />
          <ToolButton skin={model.skin} icon="/icons/xp/ie-refresh.png" onClick={() => go(active.url)} />
          <ToolButton skin={model.skin} icon="/icons/xp/ie-home.png" onClick={() => go(home)} />
          <span className="ie-sep" />
          <ToolButton skin={model.skin} icon="/icons/xp/search.png" label="Pesquisar" onClick={() => setExplorer((value) => (value === 'search' ? 'none' : 'search'))} />
          <ToolButton skin={model.skin} icon="/icons/xp/favorites.png" label="Favoritos" onClick={() => setExplorer((value) => (value === 'favorites' ? 'none' : 'favorites'))} />
          {model.skin !== 'mosaic' && <ToolButton skin={model.skin} icon="/icons/xp/ie-media.png" onClick={() => launchApp('player')} />}
          <span className="ie-sep" />
          <ToolButton skin={model.skin} icon="/icons/xp/ie-history.png" onClick={() => setExplorer((value) => (value === 'history' ? 'none' : 'history'))} />
          <ToolButton skin={model.skin} icon="/icons/xp/mail.png" onClick={() => launchApp('outlook')} />
          <ToolButton skin={model.skin} icon="/icons/xp/print.png" onClick={() => window.print()} />
          {model.skin.startsWith('ie') && <ToolButton skin={model.skin} icon="/icons/xp/notepad.png" label="Editar" onClick={() => launchApp('notepad')} />}
          {model.throbber && <span className={`ie-throbber ${active.loading ? 'busy' : ''}`} aria-hidden="true" />}
        </div>
      )}
      <div className="ie-address">
        {model.addressLabel ? <span>{model.addressLabel}</span> : null}
        <img src="/icons/xp/browser.png" width={16} height={16} alt="" />
        <input
          className="nav-address"
          value={active.draft}
          onChange={(event) => patchTab(active.id, { draft: event.target.value })}
          onKeyDown={(event) => event.key === 'Enter' && go(active.draft)}
          onFocus={() => setAddressOpen(false)}
        />
        <button
          type="button"
          className="ie-go"
          onClick={() => {
            sounds.browserClick(model.skin)
            go(active.draft)
          }}
        >
          {model.goLabel}
        </button>
        {model.linksBar && showLinks && <span className="ie-links-label">Links</span>}
      </div>
      {addressOpen && (
        <div className="ie-address-list">
          {active.history.map((item) => (
            <button key={item} type="button" onClick={() => { setAddressOpen(false); go(item) }}>
              {item}
            </button>
          ))}
        </div>
      )}
      {model.linksBar && showLinks && (
        <div className="ie-links">
          {personalLinkFavorites(favorites).slice(0, 8).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={(event) => {
                if (event.ctrlKey) openWindow(item.url)
                else go(item.url)
              }}
              onMouseEnter={() => setHoverUrl(item.url)}
              onMouseLeave={() => setHoverUrl('')}
            >
              <FavoriteIcon url={item.url} date={date} />
              {item.title}
            </button>
          ))}
        </div>
      )}
      {dialog === 'find' && (
        <div className="ie-findbar">
          <span>Localizar:</span>
          <input value={dialogText} onChange={(event) => setDialogText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && findOnPage()} />
          <button type="button" onClick={findOnPage}>Localizar próxima</button>
          <button type="button" onClick={() => setDialog('none')}>Fechar</button>
        </div>
      )}
      <div className="ie-body">
        {explorer !== 'none' && (
          <aside className="ie-explorer">
            <header>
              <strong>{explorer === 'search' ? 'Pesquisar' : explorer === 'favorites' ? 'Favoritos' : explorer === 'downloads' ? 'Downloads' : 'Histórico'}</strong>
              <button type="button" onClick={() => setExplorer('none')}>×</button>
            </header>
            {explorer === 'search' && (
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  runSearch(active.query)
                }}
              >
                <input value={active.query} onChange={(event) => patchTab(active.id, { query: event.target.value })} placeholder="Pesquisar" />
                <button type="submit">Pesquisar</button>
              </form>
            )}
            {explorer === 'favorites' && (
              <>
              <div className="ie-explorer-actions">
                <button type="button" onClick={addCurrentFavorite}>Adicionar...</button>
                <button type="button" onClick={() => setDialog('organize')}>Organizar...</button>
              </div>
              <FavoritesTree
                favorites={favorites}
                date={date}
                onOpen={openFavorite}
                onHover={setHoverUrl}
                onContext={(event, item) => {
                  event.preventDefault()
                  setFavoriteMenuAt({ x: event.clientX, y: event.clientY, item })
                }}
              />
              </>
            )}
            {explorer === 'history' && (
              <div className="ie-explorer-list">
                {historyItems.map((item) => (
                  <button key={`${item.url}-${item.visitedAt}`} type="button" onClick={() => go(item.url)}>
                    <img src="/icons/xp/ie-history.png" width={16} height={16} alt="" />
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            )}
            {explorer === 'downloads' && (
              <div className="ie-explorer-list">
                {downloadJobs.map((job) => (
                  <div key={job.id}>
                    <span>{job.name}</span>
                    <small>
                      {job.status} · {formatBytes(job.received)}
                      {job.total ? ` / ${formatBytes(job.total)}` : ''}
                      {job.speed ? ` · ${formatBytes(job.speed)}/s` : ''}
                    </small>
                    {job.status === 'running' && <button type="button" onClick={() => pauseDownload(job.id)}>Pausar</button>}
                    {(job.status === 'paused' || job.status === 'error') && <button type="button" onClick={() => void resumeDownload(job.id, date)}>Retomar</button>}
                    {(job.status === 'running' || job.status === 'paused') && <button type="button" onClick={() => cancelDownload(job.id)}>Cancelar</button>}
                    {job.status === 'done' && job.fileId && (
                      <>
                        <button type="button" onClick={() => {
                          const node = useVfs.getState().nodes[job.fileId || '']
                          if (node) void openVfsFile(node, date)
                        }}>Abrir arquivo</button>
                        <button type="button" onClick={() => launchApp('explorer', { folderId: job.folderId })}>Abrir pasta</button>
                      </>
                    )}
                    {job.error && <small>{job.error}</small>}
                  </div>
                ))}
                {downloadHistory.map((job) => (
                  <div key={`hist-${job.id}`}>
                    <span>{job.name}</span>
                    <button type="button" onClick={() => {
                      const node = job.fileId ? useVfs.getState().nodes[job.fileId] : null
                      if (node && !node.deleted) void openVfsFile(node, date)
                      else launchApp('explorer', { folderId: job.folderId })
                    }}>Abrir arquivo</button>
                    <button type="button" onClick={() => launchApp('explorer', { folderId: job.folderId })}>Abrir pasta</button>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
        <div className="nav-pages">
          {tabs.map((tab) => (
              <TabPage
                key={`${tab.id}-${tab.reloadKey}`}
                tab={tab}
                date={date}
                archiveDate={archiveDate}
                allowModernWeb={allowModernWeb}
                visible={tab.id === active.id}
                language={language}
                onQuery={(value) => patchTab(tab.id, { query: value })}
                onSearch={(value) => {
                  patchTab(tab.id, { query: value })
                  goTab(tab.id, `http://google.local/search?q=${encodeURIComponent(value.trim())}`)
                }}
                onOpen={(url) => goTab(tab.id, url)}
                onOpenModern={(url) => goTab(tab.id, typeof url === 'string' && url.trim() ? url : tab.url, 'modern')}
                onAllowModernWeb={setModernWeb}
                onReady={() => finishTab(tab.id)}
                onFailed={() => patchTab(tab.id, { failed: true, title: errorWindowTitle(language, model.name) })}
                onRefresh={() => goTab(tab.id, tab.url)}
                onDiagnose={() => setDialog('diagnose')}
                onInternetOptions={() => launchApp('control-panel', { section: 'network' })}
                onInnerNavigate={(url) => {
                  if (url === tab.url) return
                  goTab(tab.id, url, tab.remoteMode === 'modern' ? 'modern' : 'auto')
                }}
                onDownload={(url) => {
                  void saveInternetFile(url)
                }}
              />
            ))}
        </div>
      </div>
      {showStatus && (
        <div className="nav-status ie-status">
          <span className="ie-status-text">{statusText}</span>
          {active.loading && (
            <span className="ie-status-progress" aria-hidden="true">
              {Array.from({ length: 14 }, (_, index) => (
                <i key={index} className={progress >= ((index + 1) / 14) * 100 ? 'on' : ''} />
              ))}
            </span>
          )}
          <span className="ie-status-zone">
            <img src="/icons/xp/network.png" width={16} height={16} alt="" />
            Internet
          </span>
        </div>
      )}
      {dialog === 'download' && (
        <div className="ie-dialog">
          <strong>Baixar arquivo</strong>
          <p>Cole o endereço de um arquivo da internet. O download não executa o arquivo.</p>
          <input value={dialogText} onChange={(event) => setDialogText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && dialogText.trim() && saveInternetFile(dialogText)} />
          <label>
            Salvar em
            <select value={downloadFolder} onChange={(event) => setDownloadFolder(event.target.value)}>
              <option value="downloads">C:\Downloads</option>
              <option value="documents">Meus documentos</option>
              <option value="desktop">Área de trabalho</option>
              <option value="pictures">Minhas imagens</option>
              <option value="music">Minhas músicas</option>
            </select>
          </label>
          {downloadError && <p>{downloadError}</p>}
          <div className="dialog-actions">
            <button type="button" disabled={!dialogText.trim()} onClick={() => saveInternetFile(dialogText)}>
              Baixar
            </button>
            <button type="button" onClick={() => setDialog('none')}>Cancelar</button>
          </div>
        </div>
      )}
      {dialog === 'open' && (
        <div className="ie-dialog">
          <strong>Abrir</strong>
          <p>Digite o endereço de um documento ou página da Internet.</p>
          <input value={dialogText} onChange={(event) => setDialogText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && (go(dialogText), setDialog('none'))} />
          <div className="dialog-actions">
            <button type="button" onClick={() => { go(dialogText); setDialog('none') }}>OK</button>
            <button type="button" onClick={() => setDialog('none')}>Cancelar</button>
          </div>
        </div>
      )}
      {dialog === 'favorite' && (
        <div className="ie-dialog">
          <strong>Adicionar a Favoritos</strong>
          <label>
            Nome
            <input value={favoriteName} onChange={(event) => setFavoriteName(event.target.value)} />
          </label>
          <p>{active.url}</p>
          <div className="dialog-actions">
            <button type="button" onClick={() => { addFavorite(favoriteName, active.url); setDialog('none') }}>OK</button>
            <button type="button" onClick={() => setDialog('none')}>Cancelar</button>
          </div>
        </div>
      )}
      {dialog === 'organize' && (
        <div className="ie-dialog ie-dialog-wide">
          <strong>Organizar Favoritos</strong>
          <div className="ie-organize-list">
            {favorites.filter((item) => item.kind !== 'folder').map((item) => (
              <button key={item.id} type="button" className={organizeId === item.id ? 'active' : ''} onClick={() => { setOrganizeId(item.id); setFavoriteName(item.title) }}>
                {item.system ? `${item.title} (sistema)` : item.title}
              </button>
            ))}
          </div>
          <input value={favoriteName} onChange={(event) => setFavoriteName(event.target.value)} placeholder="Nome" />
          <div className="dialog-actions">
            <button type="button" disabled={!organizeId || Boolean(favorites.find((item) => item.id === organizeId)?.system)} onClick={() => organizeId && renameFavorite(organizeId, favoriteName)}>Renomear</button>
            <button type="button" disabled={!organizeId || Boolean(favorites.find((item) => item.id === organizeId)?.system)} onClick={() => { if (organizeId) removeFavorite(organizeId); setOrganizeId(null) }}>Excluir</button>
            <button type="button" onClick={() => setDialog('none')}>Fechar</button>
          </div>
        </div>
      )}
      {dialog === 'diagnose' && (
        <div className="ie-dialog">
          <strong>Diagnosticar Problemas de Conexão</strong>
          <p>O navegador verificou a conexão desta simulação.</p>
          <p>Endereço: {active.url}</p>
          <p>
            {active.failed
              ? 'O servidor não respondeu ou a página não existe no arquivo desta data. Confira o endereço, atualize a página ou autorize sites atuais em Ferramentas.'
              : 'A conexão local da simulação está disponível. Se a página não abrir, atualize ou confira o endereço.'}
          </p>
          <div className="dialog-actions">
            <button type="button" onClick={() => { setDialog('none'); go(active.url) }}>Atualizar</button>
            <button type="button" onClick={() => setDialog('none')}>Fechar</button>
          </div>
        </div>
      )}
      {favoriteMenuAt && (
        <div
          className="context-menu ie-fav-menu"
          style={{ left: favoriteMenuAt.x, top: favoriteMenuAt.y }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button type="button" onClick={() => { openFavorite(favoriteMenuAt.item.url); setFavoriteMenuAt(null) }}>Abrir</button>
          <button type="button" onClick={() => { openFavorite(favoriteMenuAt.item.url, true); setFavoriteMenuAt(null) }}>Abrir em nova janela</button>
          <button type="button" onClick={() => { launchApp('live-browser', { url: favoriteMenuAt.item.url }); setFavoriteMenuAt(null) }}>Abrir no Navegador atual</button>
        </div>
      )}
      {dialog === 'source' && (
        <div className="ie-dialog ie-dialog-wide">
          <strong>Código-fonte</strong>
          <textarea readOnly value={`${active.title}\n${active.url}\n\nA página é exibida pelo navegador da simulação.`} />
          <div className="dialog-actions">
            <button type="button" onClick={() => setDialog('none')}>Fechar</button>
          </div>
        </div>
      )}
    </div>
  )
}
