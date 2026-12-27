import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { launchApp } from '../../apps/launch'
import { ROOT_IDS } from '../../shared/ids'
import { topWindow } from '../window-manager/ops'
import { useWindows } from '../window-manager/store'
import { useSession } from '../session/store'
import {
  CLIPPY_GESTURES,
  CLIPPY_HEIGHT,
  CLIPPY_HOLDING,
  CLIPPY_IDLE_BREAKS,
  CLIPPY_WIDTH,
  clippyLocale,
  loadClippyAgent,
  nextClippyFrame,
  type ClippyAgent,
  type ClippyAnim,
} from './animations'
import { CLIPPY_TIPS } from './help'
import { useClippy } from './store'
import { ui } from '../../shared/ui'

const BALLOON_W = 252
const TAIL = 11
const GAP = 1
const HEAD_TOP = 18
const BODY_LEFT = 14
const BODY_RIGHT = 14
const BODY_BOTTOM = 18

type BalloonSide = 'n' | 's' | 'e' | 'w'

function placeBalloon(
  x: number,
  y: number,
  width: number,
  height: number,
  viewW: number,
  viewH: number,
): { left: number; top: number; side: BalloonSide; tailX: number; tailY: number } {
  const margin = 8
  const headX = x + CLIPPY_WIDTH / 2
  const headY = y + HEAD_TOP
  const fitsAbove = headY - height - TAIL - GAP >= margin
  const fitsLeft = x + BODY_LEFT - width - TAIL - GAP >= margin
  const fitsBelow = y + CLIPPY_HEIGHT - BODY_BOTTOM + TAIL + GAP + height <= viewH - margin
  let side: BalloonSide = 'n'
  let left = headX - width * 0.62
  let top = headY - height - TAIL - GAP

  if (!fitsAbove && fitsLeft) {
    side = 'w'
    left = x + BODY_LEFT - width - TAIL - GAP
    top = headY - 18
  } else if (!fitsAbove && fitsBelow) {
    side = 's'
    left = headX - width * 0.62
    top = y + CLIPPY_HEIGHT - BODY_BOTTOM + TAIL + GAP
  } else if (!fitsAbove) {
    side = 'e'
    left = x + CLIPPY_WIDTH - BODY_RIGHT + TAIL + GAP
    top = headY - 18
  }

  left = Math.max(margin, Math.min(left, viewW - width - margin))
  top = Math.max(margin, Math.min(top, viewH - height - margin))
  const tailX = Math.max(16, Math.min(headX - left, width - 16))
  const tailY = Math.max(16, Math.min(headY - top, height - 16))
  return { left, top, side, tailX, tailY }
}

function runTopicAction(action?: string): void {
  if (action === 'outlook') launchApp('outlook')
  if (action === 'explorer') launchApp('explorer', { folderId: ROOT_IDS.computer, search: '1' })
  if (action === 'display') launchApp('display', { tab: 'desktop' })
  if (action === 'messenger') launchApp('messenger')
  if (action === 'browser') launchApp('browser')
  if (action === 'notepad') launchApp('notepad')
  if (action === 'control-panel') launchApp('control-panel')
}

function greetingLine(extra: string): string {
  return extra.split('~~')[0]?.trim() || 'Oi, tudo bem? Você tem alguma dúvida?'
}

function holdAnim(state: ReturnType<typeof useClippy.getState>): ClippyAnim {
  if (state.leaving) return 'GoodBye'
  if (state.balloon === 'ask') return 'Hearing_1'
  if (state.balloon === 'results') return 'Searching'
  if (state.balloon === 'letter') return 'Writing'
  if (state.balloon === 'topic' && state.topic?.action === 'outlook') return 'SendMail'
  if (state.balloon === 'topic' && state.topic?.action === 'notepad') return 'Writing'
  if (state.balloon === 'topic') return 'Explain'
  if (state.balloon === 'tip') return 'Alert'
  return 'RestPose'
}

function afterAnimation(agent: ClippyAgent): void {
  const state = useClippy.getState()
  if (state.leaving) {
    state.finishLeave()
    return
  }
  if (state.anim === 'Show') {
    if (state.balloon === 'greet') state.setAnim(agent.animations.Greeting ? 'Greeting' : 'Wave')
    else if (state.balloon === 'letter') state.setAnim('Writing')
    else if (state.balloon) state.setAnim('Hearing_1')
    else state.setAnim('RestPose')
    return
  }
  if (state.balloon) {
    state.setAnim(holdAnim(state))
    return
  }
  state.setAnim('RestPose')
}

export function Clippy() {
  const clippy = useClippy()
  const focused = useWindows((s) => topWindow(s.windows))
  const language = useSession((s) => s.settings.language)
  const soundsOn = useSession((s) => s.experience.sounds)
  const volume = useSession((s) => s.settings.volume)
  const [agent, setAgent] = useState<ClippyAgent | null>(null)
  const [frame, setFrame] = useState(0)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [optionsTab, setOptionsTab] = useState<'options' | 'gallery'>('options')
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const layerRef = useRef<HTMLDivElement>(null)
  const balloonRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [balloonSize, setBalloonSize] = useState({ w: BALLOON_W, h: 108 })
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight })
  const locale = agent ? clippyLocale(agent, language) : null
  const animation = agent?.animations[clippy.anim] ?? agent?.animations.RestPose
  const frameCount = animation?.frames.length ?? 1
  const frameIndex = Math.min(frame, Math.max(0, frameCount - 1))

  useEffect(() => {
    void loadClippyAgent().then(setAgent).catch(() => setAgent(null))
  }, [])

  useEffect(() => {
    if (!clippy.options.useAssistant) return
    if (clippy.options.tipOfDay) {
      const timer = window.setTimeout(() => {
        useClippy.getState().summon('greet')
      }, 900)
      return () => window.clearTimeout(timer)
    }
    useClippy.getState().summon('ask')
    useClippy.getState().closeBalloon()
  }, [clippy.options.tipOfDay, clippy.options.useAssistant])

  useEffect(() => {
    if (!agent) return
    Object.values(agent.animations).forEach((item) => {
      const image = new Image()
      image.src = item.src
    })
  }, [agent])

  useEffect(() => {
    setFrame(0)
  }, [clippy.anim])

  useEffect(() => {
    if (!agent || !clippy.visible) return
    const active = agent.animations[useClippy.getState().anim] ?? agent.animations.RestPose
    if (!active) return
    let cancelled = false
    let timer = 0
    let index = 0
    let steps = 0

    const playSound = (clip: number | null) => {
      if (clip == null || !soundsOn) return
      audioRef.current?.pause()
      const audio = new Audio(`/clippy/sounds/${clip}.wav`)
      audio.volume = Math.max(0, Math.min(1, volume))
      audioRef.current = audio
      void audio.play().catch(() => undefined)
    }

    const tick = () => {
      if (cancelled) return
      const current = active.frames[index]
      if (!current) {
        afterAnimation(agent)
        return
      }
      setFrame(index)
      playSound(current.audio)
      timer = window.setTimeout(() => {
        steps += 1
        const next = nextClippyFrame(active, index)
        const holding = CLIPPY_HOLDING.includes(useClippy.getState().anim)
        if (next == null || (steps > 280 && !holding)) {
          afterAnimation(agent)
          return
        }
        if (steps > 280 && holding) {
          index = 0
          steps = 0
          tick()
          return
        }
        index = next
        tick()
      }, current.duration)
    }

    tick()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [agent, clippy.anim, clippy.playNonce, clippy.visible, soundsOn, volume])

  useEffect(() => {
    if (!clippy.leaving) return
    const timer = window.setTimeout(() => useClippy.getState().finishLeave(), 4500)
    return () => window.clearTimeout(timer)
  }, [clippy.leaving])

  useEffect(() => {
    if (!clippy.visible || clippy.leaving || clippy.balloon) return
    const timer = window.setInterval(() => {
      const state = useClippy.getState()
      if (state.anim !== 'RestPose') return
      const next = CLIPPY_IDLE_BREAKS[Math.floor(Math.random() * CLIPPY_IDLE_BREAKS.length)]
      state.setAnim(next)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [clippy.balloon, clippy.leaving, clippy.visible])

  useEffect(() => {
    if (!clippy.options.showTips || !clippy.visible) return
    const timer = window.setTimeout(() => {
      const state = useClippy.getState()
      if (!state.balloon) useClippy.setState({ lightbulb: true, tip: CLIPPY_TIPS[Math.floor(Math.random() * CLIPPY_TIPS.length)] })
    }, 18000)
    return () => window.clearTimeout(timer)
  }, [clippy.balloon, clippy.options.showTips, clippy.visible])

  useEffect(() => {
    if (!clippy.options.guessTopics || clippy.seenOutlook) return
    if (focused?.appId !== 'outlook') return
    clippy.markOutlook()
    clippy.summon('ask')
    useClippy.setState({
      query: 'configurar conta de e-mail',
      balloon: 'ask',
      anim: 'Hearing_1',
    })
  }, [clippy, focused?.appId])

  useLayoutEffect(() => {
    const layer = layerRef.current
    if (layer) setView({ w: layer.clientWidth, h: layer.clientHeight })
    const balloon = balloonRef.current
    if (!balloon) return
    const update = () => setBalloonSize({ w: balloon.offsetWidth, h: balloon.offsetHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(balloon)
    return () => observer.disconnect()
  }, [clippy.balloon, clippy.balloonMinimized, clippy.results, clippy.tip, clippy.topic, clippy.visible])

  useEffect(() => {
    const onResize = () => {
      const layer = layerRef.current
      if (layer) setView({ w: layer.clientWidth, h: layer.clientHeight })
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    const close = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Element && target.closest('.clippy-balloon, .clippy-actor, .clippy-menu, .clippy-options, .clippy-bulb, .clippy-hide')) return
      setMenu(null)
      const state = useClippy.getState()
      if (state.balloon && !state.optionsOpen) state.closeBalloon()
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [])

  const showActor = clippy.options.useAssistant && clippy.visible && Boolean(animation)
  const showNotice = clippy.hiddenNotice
  if (!showActor && !showNotice && !clippy.optionsOpen) return null

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    dragged.current = false
    drag.current = { dx: event.clientX - clippy.x, dy: event.clientY - clippy.y, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    drag.current.moved = true
    dragged.current = true
    clippy.move(event.clientX - drag.current.dx, event.clientY - drag.current.dy)
  }

  const playGesture = () => {
    const gesture = CLIPPY_GESTURES[Math.floor(Math.random() * CLIPPY_GESTURES.length)] as ClippyAnim
    clippy.setAnim(gesture)
    setMenu(null)
  }

  const balloonPos = placeBalloon(clippy.x, clippy.y, balloonSize.w, balloonSize.h, view.w, view.h)
  const balloonTitle =
    clippy.balloon === 'ask'
      ? 'O que você deseja fazer?'
      : clippy.balloon === 'greet'
        ? locale?.name || 'Clip'
        : clippy.balloon === 'results'
          ? 'Tópicos encontrados'
          : clippy.balloon === 'topic'
            ? clippy.topic?.title || 'Ajuda'
            : clippy.balloon === 'tip'
              ? 'Você sabia?'
              : clippy.balloon === 'letter'
                ? 'Assistente do Office'
                : locale?.name || 'Clip'

  return (
    <div className="clippy-layer" ref={layerRef}>
      {showActor && clippy.balloon && (
        <div
          ref={balloonRef}
          className={`clippy-balloon tail-${balloonPos.side}${clippy.balloonMinimized ? ' minimized' : ''}`}
          style={{
            left: balloonPos.left,
            top: balloonPos.top,
            '--tail-x': `${balloonPos.tailX}px`,
            '--tail-y': `${balloonPos.tailY}px`,
          } as CSSProperties}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <div className="clippy-balloon-caption">
            <span className="clippy-balloon-title">{balloonTitle}</span>
            <button
              type="button"
              className="clippy-balloon-min"
              aria-label={ui(language, clippy.balloonMinimized ? 'Restaurar balão' : 'Minimizar balão')}
              title={ui(language, clippy.balloonMinimized ? 'Restaurar' : 'Minimizar')}
              onClick={() => (clippy.balloonMinimized ? clippy.restoreBalloon() : clippy.minimizeBalloon())}
            >
              _
            </button>
            <button
              type="button"
              className="clippy-balloon-close"
              aria-label={ui(language, 'Fechar balão')}
              title={ui(language, 'Fechar')}
              onClick={() => clippy.closeBalloon()}
            >
              ×
            </button>
          </div>
          {!clippy.balloonMinimized && (
          <div className="clippy-balloon-body">
          {clippy.balloon === 'greet' && (
            <>
              <p>{greetingLine(locale?.extra || '')}</p>
              <p>{locale?.desc || 'Posso ajudar com o correio, os arquivos e as tarefas deste computador.'}</p>
              <button type="button" className="clippy-link" onClick={() => clippy.openAsk()}>{ui(language, 'Fazer uma pergunta')}</button>
              <button type="button" className="clippy-link" onClick={() => clippy.showTip()}>{ui(language, 'Ver uma dica')}</button>
            </>
          )}
          {clippy.balloon === 'ask' && (
            <>
              {clippy.options.guessTopics && focused?.appId === 'outlook' && (
                <button type="button" className="clippy-link" onClick={() => clippy.openTopic({
                  id: 'mail-account',
                  title: 'Como configurar uma conta de e-mail',
                  body: 'Abra Ferramentas > Contas, clique em Adicionar e escolha o provedor. Contas atuais costumam pedir uma senha de aplicativo.',
                  keywords: [],
                  action: 'outlook',
                })}>
                  Parece que você está usando o correio. Quer ajuda para configurar uma conta?
                </button>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  clippy.search()
                }}
              >
                <input
                  value={clippy.query}
                  onChange={(event) => clippy.setQuery(event.target.value)}
                  autoFocus
                />
                <div className="clippy-balloon-actions">
                  <button type="submit">Pesquisar</button>
                  <button type="button" onClick={() => { setOptionsTab('options'); clippy.setOptionsOpen(true) }}>Opções</button>
                  <button type="button" onClick={() => clippy.showTip()}>Dicas</button>
                </div>
              </form>
            </>
          )}
          {clippy.balloon === 'results' && (
            <>
              <p>Encontrei estes tópicos:</p>
              {clippy.results.length === 0 && <p>Não encontrei um tópico para essa pergunta. Tente outras palavras.</p>}
              {clippy.results.map((topic) => (
                <button key={topic.id} type="button" className="clippy-link" onClick={() => clippy.openTopic(topic)}>
                  {topic.title}
                </button>
              ))}
              <button type="button" className="clippy-link" onClick={() => clippy.openAsk()}>Fazer outra pergunta</button>
            </>
          )}
          {clippy.balloon === 'topic' && clippy.topic && (
            <>
              <p className="clippy-topic-body">{clippy.topic.body}</p>
              {clippy.topic.action && (
                <button type="button" onClick={() => runTopicAction(clippy.topic?.action)}>Abrir</button>
              )}
              <button type="button" className="clippy-link" onClick={() => clippy.openAsk()}>Voltar</button>
            </>
          )}
          {clippy.balloon === 'tip' && (
            <>
              <p className="clippy-topic-body">{clippy.tip}</p>
              <button type="button" className="clippy-link" onClick={() => clippy.showTip()}>Próxima dica</button>
            </>
          )}
          {clippy.balloon === 'letter' && (
            <>
              <p>Parece que você está escrevendo uma carta.</p>
              <p>Você deseja ajuda?</p>
              <ul className="clippy-choices">
                <li>
                  <button type="button" className="clippy-link" onClick={() => clippy.openTopic({
                    id: 'letter',
                    title: 'Como escrever uma carta no Bloco de notas',
                    body: 'Escreva a saudação e o texto, salve em Meus documentos e, se quiser, copie o conteúdo para o Outlook Express.',
                    keywords: [],
                    action: 'notepad',
                  })}>
                    Obter ajuda para escrever a carta
                  </button>
                </li>
                <li>
                  <button type="button" className="clippy-link" onClick={() => clippy.closeBalloon()}>Apenas digitar a carta sem ajuda</button>
                </li>
              </ul>
            </>
          )}
          </div>
          )}
        </div>
      )}

      {showActor && clippy.lightbulb && !clippy.balloon && (
        <div
          className="clippy-bulb"
          style={{ left: clippy.x + 88, top: clippy.y - 8 }}
          onClick={() => clippy.showTip(clippy.tip)}
          role="button"
          tabIndex={0}
          aria-label={ui(language, 'Dica do Clippy')}
        >
          <span className="clippy-bulb-glass" />
          <span className="clippy-bulb-base" />
        </div>
      )}

      {showActor && animation && (
        <div
          className="clippy-actor"
          style={{
            left: clippy.x,
            top: clippy.y,
            width: CLIPPY_WIDTH,
            height: CLIPPY_HEIGHT,
            backgroundImage: `url(${animation.src})`,
            backgroundSize: `${frameCount * CLIPPY_WIDTH}px ${CLIPPY_HEIGHT}px`,
            backgroundPosition: `-${frameIndex * CLIPPY_WIDTH}px 0`,
          }}
          role="button"
          tabIndex={0}
          aria-label={locale?.name || 'Clippy'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => {
            drag.current = null
          }}
          onClick={() => {
            if (dragged.current) return
            if (clippy.balloon) clippy.closeBalloon()
            else clippy.openAsk()
          }}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
            setMenu({ x: event.clientX, y: event.clientY })
          }}
        />
      )}

      {menu && showActor && (
        <div className="clippy-menu" style={{ left: menu.x, top: menu.y }} onPointerDown={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => { clippy.hide(); setMenu(null) }}>Ocultar</button>
          <button type="button" onClick={() => { setOptionsTab('options'); clippy.setOptionsOpen(true); setMenu(null) }}>Opções...</button>
          <button type="button" onClick={() => { setOptionsTab('gallery'); clippy.setOptionsOpen(true); setMenu(null) }}>Escolher assistente...</button>
          <button type="button" onClick={playGesture}>Animar!</button>
        </div>
      )}

      {clippy.optionsOpen && (
        <div className="clippy-options window" onPointerDown={(event) => event.stopPropagation()}>
          <div className="title-bar">
            <div className="title-bar-text">Assistente do Office</div>
            <div className="title-bar-controls">
              <button type="button" aria-label="Close" onClick={() => clippy.setOptionsOpen(false)} />
            </div>
          </div>
          <div className="window-body">
            <div className="clippy-tabs">
              <button type="button" className={optionsTab === 'options' ? 'active' : ''} onClick={() => setOptionsTab('options')}>Opções</button>
              <button type="button" className={optionsTab === 'gallery' ? 'active' : ''} onClick={() => setOptionsTab('gallery')}>Galeria</button>
            </div>
            {optionsTab === 'options' ? (
              <>
                <div className="field-row">
                  <input id="clippy-use" type="checkbox" checked={clippy.options.useAssistant} onChange={(event) => clippy.patchOptions({ useAssistant: event.target.checked })} />
                  <label htmlFor="clippy-use">Usar o Assistente do Office</label>
                </div>
                <div className="field-row">
                  <input id="clippy-f1" type="checkbox" checked={clippy.options.respondF1} onChange={(event) => clippy.patchOptions({ respondF1: event.target.checked })} />
                  <label htmlFor="clippy-f1">Responder à tecla F1</label>
                </div>
                <div className="field-row">
                  <input id="clippy-tips" type="checkbox" checked={clippy.options.showTips} onChange={(event) => clippy.patchOptions({ showTips: event.target.checked })} />
                  <label htmlFor="clippy-tips">Mostrar dicas</label>
                </div>
                <div className="field-row">
                  <input id="clippy-tipday" type="checkbox" checked={clippy.options.tipOfDay} onChange={(event) => clippy.patchOptions({ tipOfDay: event.target.checked })} />
                  <label htmlFor="clippy-tipday">Mostrar a dica do dia ao iniciar</label>
                </div>
                <div className="field-row">
                  <input id="clippy-guess" type="checkbox" checked={clippy.options.guessTopics} onChange={(event) => clippy.patchOptions({ guessTopics: event.target.checked })} />
                  <label htmlFor="clippy-guess">Adivinhar os tópicos da Ajuda</label>
                </div>
              </>
            ) : (
              <div className="clippy-gallery">
                <div
                  className="clippy-gallery-preview"
                  style={{
                    backgroundImage: 'url(/clippy/restpose-sheet.png)',
                    backgroundSize: `${CLIPPY_WIDTH}px ${CLIPPY_HEIGHT}px`,
                  }}
                />
                <div>
                  <p><strong>{locale?.name || 'Clip'}</strong></p>
                  <p>{locale?.desc || 'O clipe de papel padrão do Office. Ele aparece quando você pede Ajuda, pressiona F1 ou começa uma tarefa, como escrever uma carta.'}</p>
                </div>
              </div>
            )}
            <div className="clippy-balloon-actions">
              <button type="button" onClick={() => clippy.setOptionsOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      )}

      {showNotice && (
        <div className="clippy-hide window" onPointerDown={(event) => event.stopPropagation()}>
          <div className="title-bar">
            <div className="title-bar-text">Assistente do Office</div>
            <div className="title-bar-controls">
              <button type="button" aria-label="Close" onClick={() => clippy.dismissNotice()} />
            </div>
          </div>
          <div className="window-body">
            <div className="clippy-hide-body">
              <div
                className="clippy-gallery-preview"
                style={{
                  backgroundImage: 'url(/clippy/restpose-sheet.png)',
                  backgroundSize: `${CLIPPY_WIDTH}px ${CLIPPY_HEIGHT}px`,
                }}
              />
              <div>
                <p><strong>{locale?.name || 'Clip'} foi ocultado.</strong></p>
                <p>Para vê-lo de novo, pressione F1, abra Ajuda e suporte no menu Iniciar ou use Mostrar o Assistente do Office no menu Ajuda.</p>
              </div>
            </div>
            <div className="clippy-hide-actions">
              <button type="button" onClick={() => clippy.summon('ask')}>Mostrar novamente</button>
              <button type="button" onClick={() => clippy.dismissNotice()}>Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
