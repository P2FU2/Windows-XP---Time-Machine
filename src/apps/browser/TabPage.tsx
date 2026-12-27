import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { HistoricalEngine } from '../../os/historical/engine'
import { useWorld } from '../../world/store'
import { BuscaHome } from '../search/BuscaHome'
import { BuscaResults } from '../search/BuscaResults'
import { IeHome } from './IeHome'
import {
  isGoogleUrl,
  isHomeUrl,
  isModernUrl,
  localSiteFor,
  queryFromUrl,
  searchArchive,
  type ArchiveHit,
} from './archive'
import { ArchivePage, ModernPage } from './RemotePage'
import { IeErrorPage } from './IeErrorPage'
import type { Language } from '../../shared/types'

export interface BrowserTab {
  id: string
  url: string
  draft: string
  history: string[]
  index: number
  query: string
  loading: boolean
  pendingUrl: string
  remoteMode: 'archive' | 'modern'
  reloadKey: number
  title: string
  awaiting: boolean
  failed: boolean
}

interface TabPageProps {
  tab: BrowserTab
  date: string
  archiveDate: string
  allowModernWeb: boolean
  visible: boolean
  language: Language
  onQuery: (value: string) => void
  onSearch: (value: string) => void
  onOpen: (url: string) => void
  onOpenModern: (url?: string) => void
  onAllowModernWeb: (value: boolean) => void
  onReady: () => void
  onFailed: () => void
  onRefresh: () => void
  onDiagnose: () => void
  onInternetOptions: () => void
  onInnerNavigate: (url: string) => void
  onDownload?: (url: string) => void
}

export function TabPage({
  tab,
  date,
  archiveDate,
  allowModernWeb,
  visible,
  language,
  onQuery,
  onSearch,
  onOpen,
  onOpenModern,
  onAllowModernWeb,
  onReady,
  onFailed,
  onRefresh,
  onDiagnose,
  onInternetOptions,
  onInnerNavigate,
  onDownload,
}: TabPageProps) {
  const universe = useWorld((s) => s.universe)
  const frame = useRef<HTMLIFrameElement | null>(null)
  const readyRef = useRef(onReady)
  const [remoteHits, setRemoteHits] = useState<ArchiveHit[]>([])
  const [searching, setSearching] = useState(false)
  const liveModern = tab.remoteMode === 'modern' && allowModernWeb
  const activeQuery = liveModern ? null : queryFromUrl(tab.url)

  useEffect(() => {
    readyRef.current = onReady
  }, [onReady])

  const localResults = useMemo(() => {
    if (!universe || !activeQuery) return []
    return searchArchive(universe, archiveDate, activeQuery)
  }, [activeQuery, archiveDate, universe])

  const results = useMemo(() => {
    const seen = new Set<string>()
    return [...remoteHits, ...localResults].filter((item) => {
      const key = item.url.replace(/\/$/, '').toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [localResults, remoteHits])

  useEffect(() => {
    if (!activeQuery) {
      setRemoteHits([])
      setSearching(false)
      return
    }
    if (tab.awaiting) return
    let cancelled = false
    setSearching(true)
    fetch(`/itm-browse/search?q=${encodeURIComponent(activeQuery)}&date=${encodeURIComponent(archiveDate)}`)
      .then((response) => response.json() as Promise<{ hits?: Array<{ title: string; url: string; description: string; publishedAt: string }> }>)
      .then((data) => {
        if (cancelled) return
        setRemoteHits(
          (data.hits ?? []).map((item, index) => ({
            id: `remote_${index}_${item.url}`,
            title: item.title,
            description: item.description,
            url: item.url,
            publishedAt: item.publishedAt,
            kind: 'historical',
            category: 'Arquivo',
            keywords: [],
          })),
        )
      })
      .catch(() => {
        if (!cancelled) setRemoteHits([])
      })
      .finally(() => {
        if (!cancelled) {
          setSearching(false)
          readyRef.current()
        }
      })
    return () => {
      cancelled = true
    }
  }, [activeQuery, archiveDate, tab.awaiting, tab.reloadKey])

  useEffect(() => {
    if (tab.awaiting) return
    if (activeQuery) return
    if (isModernUrl(tab.url) && !(tab.remoteMode === 'modern' && allowModernWeb)) return
    if (isModernUrl(tab.url) && tab.remoteMode === 'modern' && allowModernWeb) return
    readyRef.current()
  }, [activeQuery, allowModernWeb, tab.awaiting, tab.remoteMode, tab.reloadKey, tab.url])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return
      if (event.data?.type === 'itm-download' && typeof event.data.url === 'string') {
        onDownload?.(event.data.url)
        return
      }
      if (event.data?.type !== 'itm-browse' || typeof event.data.url !== 'string') return
      onInnerNavigate(event.data.url)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onDownload, onInnerNavigate])

  const renderLocal = (pageUrl: string): ReactNode => {
    const pageDoc = universe?.history.find((item) => item.url === pageUrl)
    const pageVisible = pageDoc ? HistoricalEngine.isOnOrBefore(pageDoc.publishedAt, date) : true
    const pageSite = localSiteFor(pageUrl)
    if (isHomeUrl(pageUrl) || pageUrl === 'about:blank') {
      return (
        <IeHome
          query={tab.query}
          onQuery={onQuery}
          onSearch={() => onSearch(tab.query)}
          onOpen={onOpen}
        />
      )
    }
    if (isGoogleUrl(pageUrl)) {
      return (
        <BuscaHome
          query={tab.query}
          onQuery={onQuery}
          onSearch={() => onSearch(tab.query)}
          onLucky={() => {
            if (!tab.query.trim()) return
            const first = results[0] ?? (universe ? searchArchive(universe, date, tab.query)[0] : undefined)
            if (first) onOpen(first.url)
            else onSearch(tab.query)
          }}
        />
      )
    }
    if (pageSite && !pageDoc) {
      return (
        <article className="ie-local-page">
          <h2>{pageSite.title}</h2>
          <p>{pageSite.description}</p>
          <p>{pageSite.appHint}</p>
        </article>
      )
    }
    if (pageDoc && pageVisible) {
      return (
        <article className="ie-local-page">
          <h2>{pageDoc.title}</h2>
          <p>
            <span className="badge">{pageDoc.kind === 'historical' ? 'histórico' : pageDoc.kind === 'reconstructed' ? 'reconstruído' : 'ficcional'}</span> Publicado em {pageDoc.publishedAt}
          </p>
          <p>{pageDoc.description}</p>
        </article>
      )
    }
    if (pageDoc && !pageVisible) {
      return (
        <IeErrorPage language={language} onRefresh={onRefresh} onDiagnose={onDiagnose} onInternetOptions={onInternetOptions} onFailed={onFailed} />
      )
    }
    return <IeErrorPage language={language} onRefresh={onRefresh} onDiagnose={onDiagnose} onInternetOptions={onInternetOptions} onFailed={onFailed} />
  }

  return (
    <div className={`nav-page ${tab.loading ? 'loading' : ''} ${visible ? '' : 'nav-page-hidden'}`} hidden={!visible}>
      {tab.loading && <div className="ie-loading-blank" aria-hidden="true" />}
      {(isHomeUrl(tab.url) || tab.url === 'about:blank' || (isGoogleUrl(tab.url) && !(tab.remoteMode === 'modern' && allowModernWeb))) && renderLocal(tab.url)}
      {activeQuery && (
        <BuscaResults
          query={tab.query || activeQuery}
          results={results}
          searching={searching}
          allowModernWeb={allowModernWeb}
          onQuery={onQuery}
          onSearch={() => onSearch(tab.query || activeQuery)}
          onOpen={onOpen}
          onAllowModernWeb={onAllowModernWeb}
          onOpenModern={() => onOpenModern(tab.query || activeQuery)}
        />
      )}
      {!isHomeUrl(tab.url) && tab.url !== 'about:blank' && !isGoogleUrl(tab.url) && !activeQuery && !isModernUrl(tab.url) && tab.url.startsWith('partilha://faixa/') && universe && (
        <article className="ie-local-page">
          <h2>{universe.tracks.find((item) => `partilha://faixa/${item.id}` === tab.url)?.title ?? 'Faixa do BearShare'}</h2>
          <p>{universe.tracks.find((item) => `partilha://faixa/${item.id}` === tab.url)?.album ?? 'Metadados da simulação.'}</p>
        </article>
      )}
      {!isHomeUrl(tab.url) &&
        tab.url !== 'about:blank' &&
        !isGoogleUrl(tab.url) &&
        !activeQuery &&
        !isModernUrl(tab.url) &&
        !tab.url.startsWith('partilha://') &&
        renderLocal(tab.url)}
      {isModernUrl(tab.url) && tab.remoteMode === 'modern' && allowModernWeb && (
        <ModernPage url={tab.url} date={archiveDate} onReady={onReady} onFrame={(node) => { frame.current = node }} />
      )}
      {isModernUrl(tab.url) && !(tab.remoteMode === 'modern' && allowModernWeb) && (
        <ArchivePage
          url={tab.url}
          date={archiveDate}
          allowModernWeb={allowModernWeb}
          language={language}
          onOpenModern={onOpenModern}
          renderLocal={renderLocal}
          onReady={onReady}
          onFailed={onFailed}
          onRefresh={onRefresh}
          onDiagnose={onDiagnose}
          onInternetOptions={onInternetOptions}
          onFrame={(node) => { frame.current = node }}
        />
      )}
    </div>
  )
}
