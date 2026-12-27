import { useEffect, useRef, useState, type ReactNode } from 'react'
import { browseSrc, historicalAlias } from './hosts'
import { IeErrorPage } from './IeErrorPage'
import { launchApp } from '../launch'
import type { Language } from '../../shared/types'

const ARCHIVE_SANDBOX = 'allow-scripts allow-forms allow-popups allow-downloads allow-pointer-lock allow-presentation'
const MODERN_SANDBOX = `${ARCHIVE_SANDBOX} allow-same-origin allow-modals allow-popups-to-escape-sandbox`

interface ArchivePageProps {
  url: string
  date: string
  allowModernWeb: boolean
  language: Language
  onOpenModern: () => void
  renderLocal: (localUrl: string) => ReactNode
  onReady?: () => void
  onFailed?: () => void
  onRefresh?: () => void
  onDiagnose?: () => void
  onInternetOptions?: () => void
  onFrame?: (frame: HTMLIFrameElement | null) => void
}

export function ArchivePage({
  url,
  date,
  allowModernWeb,
  language,
  onOpenModern,
  renderLocal,
  onReady,
  onFailed,
  onRefresh,
  onDiagnose,
  onInternetOptions,
  onFrame,
}: ArchivePageProps) {
  const alias = historicalAlias(url)
  const [state, setState] = useState<'loading' | 'archive' | 'fallback'>('loading')
  const [stamp, setStamp] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)
  const readyRef = useRef(onReady)

  useEffect(() => {
    readyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    let cancelled = false
    setState('loading')
    setStamp('')
    fetch(`/itm-browse/resolve?url=${encodeURIComponent(url)}&date=${encodeURIComponent(date)}`)
      .then((response) => response.json() as Promise<{ archiveReady?: boolean; timestamp?: string }>)
      .then((data) => {
        if (cancelled) return
        if (data.timestamp) setStamp(data.timestamp)
        setState(data.archiveReady ? 'archive' : 'fallback')
      })
      .catch(() => {
        if (!cancelled) setState('fallback')
      })
    return () => {
      cancelled = true
    }
  }, [date, url])

  useEffect(() => {
    onFrame?.(frame.current)
    return () => onFrame?.(null)
  }, [onFrame, state])

  useEffect(() => {
    if (state === 'fallback') readyRef.current?.()
  }, [state])

  if (state === 'loading') return <p className="ie-local-page">Procurando a captura completa desta data no arquivo...</p>

  if (state === 'archive') {
    const captured = stamp ? `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}` : date
    return (
      <div className="ie-remote-shell">
        <div className="ie-remote-bar">
          <span>Arquivo de {captured}</span>
          {allowModernWeb && (
            <button type="button" onClick={() => onOpenModern()}>
              Abrir site atual
            </button>
          )}
        </div>
        <iframe
          ref={frame}
          className="ie-modern"
          title={url}
          src={browseSrc(url, date, 'archive')}
          sandbox={ARCHIVE_SANDBOX}
          allow="autoplay; fullscreen; gamepad; encrypted-media; picture-in-picture"
          onLoad={() => readyRef.current?.()}
        />
      </div>
    )
  }

  if (alias) {
    return (
      <div className="ie-remote-shell">
        <div className="ie-remote-bar">
          <span>Não há captura completa desta data. Página local da simulação.</span>
          {allowModernWeb && (
            <button type="button" onClick={() => onOpenModern()}>
              Abrir site atual
            </button>
          )}
        </div>
        {renderLocal(alias)}
      </div>
    )
  }

  if (allowModernWeb) {
    return <ModernPage url={url} date={date} onReady={onReady} onFrame={onFrame} />
  }

  return (
    <IeErrorPage
      language={language}
      onRefresh={() => onRefresh?.()}
      onDiagnose={() => onDiagnose?.()}
      onInternetOptions={() => onInternetOptions?.()}
      onFailed={onFailed}
    />
  )
}

export function ModernPage({
  url,
  date,
  onReady,
  onFrame,
}: {
  url: string
  date: string
  onReady?: () => void
  onFrame?: (frame: HTMLIFrameElement | null) => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const readyRef = useRef(onReady)
  useEffect(() => {
    readyRef.current = onReady
  }, [onReady])
  useEffect(() => {
    onFrame?.(frame.current)
    return () => onFrame?.(null)
  }, [onFrame, url])
  return (
    <div className="ie-remote-shell">
      <div className="ie-remote-bar">
        <span>Site atual autorizado</span>
        <button type="button" onClick={() => launchApp('live-browser', { url })}>
          Abrir no Navegador atual
        </button>
      </div>
      <iframe
        ref={frame}
        className="ie-modern"
        title={url}
        src={browseSrc(url, date, 'modern')}
        sandbox={MODERN_SANDBOX}
        allow="autoplay; fullscreen; gamepad; encrypted-media; picture-in-picture"
        onLoad={() => readyRef.current?.()}
      />
    </div>
  )
}
