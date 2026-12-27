import { useEffect, useMemo, useState } from 'react'
import { useSession } from '../../os/session/store'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'

const TOUR_ROOT = '/tour-content'
const TOUR_PLAYER = `${TOUR_ROOT}/run`

type TourMode = 'ask' | 'animated' | 'text'
type TourChoice = 'animated' | 'text'

interface TourChapter {
  id: string
  title: string
  lines: string[]
}

function parseTourText(raw: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const line of raw.split(/\r?\n/)) {
    const match = /^&([^=]+)=(.*)$/.exec(line.trim())
    if (match) values[match[1]] = match[2].replace(/<BR>/gi, ' ').trim()
  }
  return values
}

async function readTourFile(name: string): Promise<string> {
  const response = await fetch(`${TOUR_ROOT}/${name}`)
  if (!response.ok) throw new Error(name)
  return response.text()
}

export function TourApp({ windowId, setTitle }: AppLaunchContext) {
  const language = useSession((s) => s.settings.language)
  const pt = language === 'pt'
  const [mode, setMode] = useState<TourMode>('ask')
  const [choice, setChoice] = useState<TourChoice>('animated')
  const [status, setStatus] = useState('')
  const [chapters, setChapters] = useState<TourChapter[]>([])
  const [chapterIndex, setChapterIndex] = useState(0)

  const copy = useMemo(
    () =>
      pt
        ? {
            title: 'Windows XP Tour',
            welcome: 'Bem-vindo ao tour do Windows XP!',
            question: 'O tour está disponível em dois formatos. Qual formato você prefere?',
            animated: 'Executar o tour animado que apresenta texto, animação, música e narração de voz.',
            text: 'Executar o tour não animado que apresenta apenas texto e imagens.',
            back: '< Voltar',
            next: 'Avançar >',
            cancel: 'Cancelar',
            missing: 'Os arquivos do tour não estão neste computador.',
            loading: 'Iniciando o tour...',
            exit: 'Sair do tour',
            previous: 'Anterior',
            following: 'Próximo',
          }
        : {
            title: 'Windows XP Tour',
            welcome: 'Welcome to the Windows XP Tour!',
            question: 'The tour is available in two formats. Which format do you prefer?',
            animated: 'Play the animated tour that features text, animation, music, and voice narration.',
            text: 'Play the non-animated tour that features text and images only.',
            back: '< Back',
            next: 'Next >',
            cancel: 'Cancel',
            missing: 'The tour files are not on this computer.',
            loading: 'Starting the tour...',
            exit: 'Exit Tour',
            previous: 'Previous',
            following: 'Next',
          },
    [pt],
  )

  useEffect(() => {
    setTitle(copy.title)
  }, [copy.title, setTitle])

  useEffect(() => {
    if (mode !== 'animated') return
    let cancelled = false
    setStatus(copy.loading)
    void fetch(`${TOUR_ROOT}/tour.swf`, { method: 'HEAD' })
      .then((response) => {
        if (cancelled) return
        setStatus(response.ok ? '' : copy.missing)
      })
      .catch(() => {
        if (!cancelled) setStatus(copy.missing)
      })
    return () => {
      cancelled = true
    }
  }, [copy.loading, copy.missing, mode])

  const close = () => useWindows.getState().close(windowId)

  useEffect(() => {
    if (mode !== 'animated') return
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      if (event.data === 'itm-tour-quit') useWindows.getState().close(windowId)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [mode, windowId])

  const startTour = () => {
    const win = useWindows.getState().windows.find((item) => item.id === windowId)
    if (win) {
      useWindows.getState().resize(windowId, {
        x: win.x,
        y: win.y,
        width: Math.max(win.width, 656),
        height: Math.max(win.height, 530),
      })
    }
    if (choice === 'animated') {
      setMode('animated')
      return
    }
    setMode('text')
    setStatus(copy.loading)
    void Promise.all([
      readTourFile('intro.txt'),
      readTourFile('nav.txt'),
      readTourFile('segment1.txt'),
      readTourFile('segment2.txt'),
      readTourFile('segment3.txt'),
      readTourFile('segment4.txt'),
      readTourFile('segment5.txt'),
    ])
      .then(([intro, nav, s1, s2, s3, s4, s5]) => {
        const introMap = parseTourText(intro)
        const navMap = parseTourText(nav)
        const maps = [s1, s2, s3, s4, s5].map(parseTourText)
        const nextChapters: TourChapter[] = [
          {
            id: 'intro',
            title: navMap.h_Segment1a || introMap.h_Segment1 || copy.title,
            lines: [navMap.t_attractLoopMain, introMap.t_articleRef].filter(Boolean),
          },
          ...maps.map((map, index) => ({
            id: `segment${index + 1}`,
            title: map[`h_Segment${index + 1}`] || introMap[`h_Segment${index + 1}`] || `Segment ${index + 1}`,
            lines: Object.entries(map)
              .filter(([key]) => key.startsWith('ss_text') || key.startsWith('t_') || key.startsWith('h_'))
              .map(([, value]) => value)
              .filter((value, lineIndex, all) => value && all.indexOf(value) === lineIndex),
          })),
        ]
        setChapters(nextChapters)
        setChapterIndex(0)
        setStatus('')
      })
      .catch(() => setStatus(copy.missing))
  }

  if (mode === 'animated') {
    return (
      <div className="app-tour playing">
        {status ? <p className="tour-status">{status}</p> : <iframe className="tour-stage" title={copy.title} src={TOUR_PLAYER} />}
      </div>
    )
  }

  if (mode === 'text') {
    const chapter = chapters[chapterIndex]
    return (
      <div className="app-tour text-tour">
        <div className="tour-text-head">
          <img src="/icons/start-emblem.png" width={36} height={36} alt="" />
          <strong>{chapter?.title || copy.title}</strong>
        </div>
        {status && <p>{status}</p>}
        {chapter && (
          <ul>
            {chapter.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        <div className="tour-actions">
          <button type="button" disabled={chapterIndex === 0} onClick={() => setChapterIndex((value) => Math.max(0, value - 1))}>
            {copy.previous}
          </button>
          <button
            type="button"
            disabled={chapterIndex >= chapters.length - 1}
            onClick={() => setChapterIndex((value) => Math.min(chapters.length - 1, value + 1))}
          >
            {copy.following}
          </button>
          <button type="button" onClick={close}>
            {copy.exit}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-tour welcome">
      <div className="tour-welcome-body">
        <div className="tour-welcome-art">
          <img src="/icons/start-emblem.png" width={120} height={120} alt="" />
        </div>
        <div className="tour-welcome-copy">
          <h2>{copy.welcome}</h2>
          <p>{copy.question}</p>
          <div className="tour-choice">
            <input id="tour-animated" type="radio" name="tour-format" checked={choice === 'animated'} onChange={() => setChoice('animated')} />
            <label htmlFor="tour-animated">{copy.animated}</label>
          </div>
          <div className="tour-choice">
            <input id="tour-text" type="radio" name="tour-format" checked={choice === 'text'} onChange={() => setChoice('text')} />
            <label htmlFor="tour-text">{copy.text}</label>
          </div>
        </div>
      </div>
      <div className="tour-welcome-foot">
        <button type="button" disabled>
          {copy.back}
        </button>
        <button type="button" onClick={startTour}>
          {copy.next}
        </button>
        <button type="button" onClick={close}>
          {copy.cancel}
        </button>
      </div>
    </div>
  )
}
