import { useEffect, useMemo, useRef, useState } from 'react'
import { launchApp } from '../launch'
import type { AppLaunchContext } from '../types'
import { useSession } from '../../os/session/store'
import { useClock } from '../../os/clock/store'
import { useBrowserLibrary } from '../browser/library'
import { FavoritesTree } from '../browser/FavoritesTree'
import { pageTitle } from '../browser/pageTitle'
import { isLocalBrowseUrl, officialBrowseUrl, openOfficialPage } from './openLive'

interface LiveTab {
  id: string
  url: string
  draft: string
  title: string
  history: string[]
  index: number
}

function makeTab(url = 'about:home'): LiveTab {
  return {
    id: `live-${Math.random().toString(36).slice(2, 9)}`,
    url,
    draft: url === 'about:home' ? '' : url,
    title: url === 'about:home' ? 'Nova aba' : pageTitle(url),
    history: [url],
    index: 0,
  }
}

export function LiveBrowserApp({ payload, setTitle }: AppLaunchContext) {
  const allowModernWeb = useSession((s) => Boolean(s.experience.allowModernWeb))
  const patchExperience = useSession((s) => s.patchExperience)
  const date = useClock((s) => s.currentDateString())
  const favorites = useBrowserLibrary((s) => s.favorites)
  const loadLibrary = useBrowserLibrary((s) => s.load)
  const addHistory = useBrowserLibrary((s) => s.addHistory)
  const startUrl = payload.url && officialBrowseUrl(payload.url) ? officialBrowseUrl(payload.url)! : 'about:home'
  const [tabs, setTabs] = useState<LiveTab[]>([makeTab(startUrl)])
  const [activeId, setActiveId] = useState(tabs[0].id)
  const [showFavorites, setShowFavorites] = useState(true)
  const [note, setNote] = useState('')
  const openedStart = useRef(false)
  const active = tabs.find((tab) => tab.id === activeId) ?? tabs[0]

  useEffect(() => {
    void loadLibrary()
  }, [loadLibrary])

  useEffect(() => {
    setTitle(active.url === 'about:home' ? 'Navegador atual' : `${active.title} - Navegador atual`)
  }, [active.title, active.url, setTitle])

  const patchTab = (tabId: string, patch: Partial<LiveTab>) => {
    setTabs((prev) => prev.map((tab) => (tab.id === tabId ? { ...tab, ...patch } : tab)))
  }

  const openTabPage = (tab: LiveTab, url: string, replace = false) => {
    if (isLocalBrowseUrl(url) && !url.toLowerCase().startsWith('about:')) {
      launchApp('browser', { url })
      setNote('Este endereço da simulação abre no Navegador da época.')
      return
    }
    const target = officialBrowseUrl(url)
    if (!target) {
      patchTab(tab.id, { url: 'about:home', draft: '', title: 'Nova aba' })
      setNote('')
      return
    }
    if (!allowModernWeb) {
      setNote('Autorize os sites atuais para abrir a internet de hoje neste navegador.')
      return
    }
    const opened = openOfficialPage(target, `itm-live-${tab.id}`)
    if (!opened) {
      setNote('Não foi possível abrir este endereço.')
      return
    }
    const history = replace ? tab.history : [...tab.history.slice(0, tab.index + 1), target]
    const index = replace ? tab.index : history.length - 1
    patchTab(tab.id, {
      url: target,
      draft: target,
      title: pageTitle(target),
      history: replace ? tab.history.map((item, itemIndex) => (itemIndex === tab.index ? target : item)) : history,
      index: replace ? tab.index : index,
    })
    addHistory(pageTitle(target), target, date)
    setNote(`Aberto no navegador desta máquina: ${target}`)
  }

  useEffect(() => {
    if (openedStart.current) return
    openedStart.current = true
    if (startUrl !== 'about:home') openTabPage(tabs[0], startUrl, true)
    // Start URL is opened once when the window launches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const go = (raw: string) => openTabPage(active, raw)

  const travel = (delta: number) => {
    const nextIndex = active.index + delta
    const next = active.history[nextIndex]
    if (!next) return
    patchTab(active.id, { index: nextIndex, url: next, draft: next === 'about:home' ? '' : next, title: next === 'about:home' ? 'Nova aba' : pageTitle(next) })
    if (next !== 'about:home') openTabPage({ ...active, index: nextIndex }, next, true)
  }

  const addTab = () => {
    const tab = makeTab()
    setTabs((prev) => [...prev, tab])
    setActiveId(tab.id)
    setNote('')
  }

  const closeTab = (tabId: string) => {
    setTabs((prev) => {
      const next = prev.filter((tab) => tab.id !== tabId)
      if (next.length === 0) {
        const home = makeTab()
        setActiveId(home.id)
        return [home]
      }
      if (activeId === tabId) setActiveId(next[0].id)
      return next
    })
  }

  const favoriteDate = useMemo(() => date, [date])

  return (
    <div className="live-browser">
      <div className="live-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={tab.id === active.id ? 'live-tab active' : 'live-tab'}
            onClick={() => setActiveId(tab.id)}
          >
            <span>{tab.title}</span>
            <span
              className="live-tab-close"
              onClick={(event) => {
                event.stopPropagation()
                closeTab(tab.id)
              }}
            >
              ×
            </span>
          </button>
        ))}
        <button type="button" className="live-tab-add" onClick={addTab} aria-label="Nova aba">
          +
        </button>
      </div>
      <div className="live-toolbar">
        <button type="button" onClick={() => travel(-1)} disabled={active.index === 0}>
          Voltar
        </button>
        <button type="button" onClick={() => travel(1)} disabled={active.index >= active.history.length - 1}>
          Avançar
        </button>
        <button type="button" onClick={() => active.url !== 'about:home' && go(active.url)} disabled={active.url === 'about:home'}>
          Atualizar
        </button>
        <button type="button" onClick={() => { patchTab(active.id, { url: 'about:home', draft: '', title: 'Nova aba' }); setNote('') }}>
          Início
        </button>
        <button type="button" onClick={() => setShowFavorites((value) => !value)}>
          Favoritos
        </button>
        <form
          className="live-address"
          onSubmit={(event) => {
            event.preventDefault()
            go(active.draft)
          }}
        >
          <input
            value={active.draft}
            onChange={(event) => patchTab(active.id, { draft: event.target.value })}
            placeholder="Digite um endereço ou uma pesquisa"
            aria-label="Endereço"
          />
          <button type="submit">Ir</button>
        </form>
      </div>
      {!allowModernWeb && (
        <div className="live-banner">
          <span>Os sites atuais estão bloqueados.</span>
          <button type="button" onClick={() => patchExperience({ allowModernWeb: true })}>
            Autorizar sites atuais
          </button>
        </div>
      )}
      <div className="live-body">
        {showFavorites && (
          <aside className="live-favs">
            <strong>Favoritos</strong>
            <FavoritesTree
              favorites={favorites}
              date={favoriteDate}
              onOpen={(url) => go(url)}
            />
          </aside>
        )}
        <section className="live-stage">
          {active.url === 'about:home' ? (
            <div className="live-home">
              <h1>Navegador atual</h1>
              <p>
                Este programa abre o endereço real no navegador desta máquina. Jogos e sites que pedem Chrome, Edge ou Firefox
                rodam nessa janela, com o motor oficial já instalado.
              </p>
              <p>O Navegador da época continua disponível para as páginas antigas e para o Google dentro da janela clássica.</p>
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  go(active.draft)
                }}
              >
                <input
                  value={active.draft}
                  onChange={(event) => patchTab(active.id, { draft: event.target.value })}
                  placeholder="https://"
                  aria-label="Endereço da página inicial"
                />
                <button type="submit">Abrir</button>
              </form>
            </div>
          ) : (
            <div className="live-home">
              <h1>{active.title}</h1>
              <p>{active.url}</p>
              <p>{note || 'A página abre numa janela do navegador desta máquina.'}</p>
              <button type="button" onClick={() => go(active.url)}>
                Reabrir página
              </button>
            </div>
          )}
          {note && active.url === 'about:home' ? <p className="live-note">{note}</p> : null}
        </section>
      </div>
    </div>
  )
}
