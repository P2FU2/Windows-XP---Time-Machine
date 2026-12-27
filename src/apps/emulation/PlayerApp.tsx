import { useEffect, useRef, useState } from 'react'
import { loadLibrary, playerRuntimeUrl } from '../../emulation/catalog'
import { prepareUserLibrary } from '../../emulation/imports'
import { missingRequirement } from '../../emulation/runtime'
import { exportGameSave, loadGameSave, storeGameSave } from '../../emulation/saves'
import type { EmulationGame } from '../../emulation/types'
import type { AppLaunchContext } from '../types'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import { AppIcon } from '../icons'

export function PlayerApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [game, setGame] = useState<EmulationGame | null>(null)
  const [status, setStatus] = useState('Preparando o jogador...')
  const [paused, setPaused] = useState(false)
  const [frameKey, setFrameKey] = useState(0)
  const gameId = payload.gameId

  useEffect(() => {
    if (!gameId) {
      setStatus('Nenhum jogo foi informado.')
      return
    }
    void prepareUserLibrary()
      .then(() => loadLibrary())
      .then(async (games) => {
        const found = games.find((item) => item.id === gameId) ?? null
        setGame(found)
        if (!found) {
          setStatus('Jogo não encontrado na biblioteca.')
          return
        }
        setTitle(found.title)
        const missing = missingRequirement(found)
        if (missing) {
          setStatus(missing)
          return
        }
        const save = found.saves ? await loadGameSave(found.id) : null
        setStatus(save ? 'Retomando o progresso salvo...' : `Iniciando ${found.title}`)
      })
      .catch((err: unknown) => setStatus(err instanceof Error ? err.message : 'Falha ao abrir o jogo'))
  }, [gameId, setTitle, frameKey])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { source?: string; type?: string; text?: string; gameId?: string; data?: string; message?: string }
      if (!data || data.source !== 'nostalgia-emu') return
      if (data.type === 'status' && data.text) setStatus(data.text)
      if (data.type === 'ready') {
        setStatus('Em execução')
        frame.current?.focus()
        frame.current?.contentWindow?.focus()
      }
      if (data.type === 'error') setStatus(data.message || 'Falha no motor')
      if (data.type === 'save' && data.gameId && data.data) void storeGameSave(data.gameId, data.data)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    const node = frame.current
    return () => {
      if (!node) return
      node.contentWindow?.postMessage({ source: 'nostalgia-emu-host', type: 'destroy' }, '*')
      node.src = 'about:blank'
    }
  }, [frameKey])

  const focusFrame = () => {
    const node = frame.current
    if (!node) return
    node.focus()
    node.contentWindow?.focus()
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const node = frame.current
      if (!node) return
      const host = node.closest('.os-window')
      if (!host || host.classList.contains('inactive')) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return
      }
      if (target && node.contains(target)) return
      node.contentWindow?.postMessage(
        {
          source: 'nostalgia-emu-host',
          type: event.type,
          key: event.key,
          code: event.code,
          keyCode: event.keyCode,
          shiftKey: event.shiftKey,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
        },
        '*',
      )
      if (event.key.startsWith('Arrow') || event.key === ' ' || event.key === 'Escape') event.preventDefault()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keyup', onKey, true)
    }
  }, [])

  const fullscreen = () => {
    const node = frame.current
    if (!node) return
    node.contentWindow?.postMessage({ source: 'nostalgia-emu-host', type: 'fullscreen' }, '*')
    if (node.requestFullscreen) void node.requestFullscreen()
  }

  const togglePause = () => {
    const next = !paused
    setPaused(next)
    frame.current?.contentWindow?.postMessage({ source: 'nostalgia-emu-host', type: next ? 'pause' : 'resume' }, '*')
    setStatus(next ? 'Pausado' : 'Em execução')
  }

  const restart = () => {
    setPaused(false)
    setStatus(game ? `Reiniciando ${game.title}` : 'Reiniciando...')
    setFrameKey((value) => value + 1)
  }

  const canPlay = Boolean(game && !missingRequirement(game))

  return (
    <div className="emu-player xp-explorer" onMouseDown={focusFrame}>
      <MenuBar
        menus={[
          {
            label: 'Jogo',
            items: [
              { label: paused ? 'Continuar' : 'Pausar', disabled: !canPlay, onClick: togglePause },
              { label: 'Reiniciar', disabled: !canPlay, onClick: restart },
              { label: 'Tela cheia', disabled: !canPlay, onClick: fullscreen },
              { separator: true, label: '' },
              {
                label: 'Exportar save',
                disabled: !game?.saves,
                onClick: () =>
                  game &&
                  void exportGameSave(game.id, game.title).catch((err: unknown) =>
                    setStatus(err instanceof Error ? err.message : 'Falha ao exportar o save'),
                  ),
              },
              {
                label: 'Janela externa',
                disabled: !game?.sourceUrl,
                onClick: () => game?.sourceUrl && window.open(game.sourceUrl, '_blank', 'noopener,noreferrer'),
              },
              { separator: true, label: '' },
              { label: 'Fechar', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          {
            label: 'Exibir',
            items: [{ label: 'Tela cheia', disabled: !canPlay, onClick: fullscreen }],
          },
          {
            label: 'Ajuda',
            items: [
              {
                label: 'Sobre o jogador',
                onClick: () => window.alert('O jogador executa o emulador ou o jogo escolhido na Biblioteca de jogos.'),
              },
            ],
          },
        ]}
      />
      <div className="xp-explorer-toolbar">
        <button type="button" disabled={!canPlay} onClick={togglePause}>
          <AppIcon id="player" size={16} />
          {paused ? 'Continuar' : 'Pausar'}
        </button>
        <button type="button" disabled={!canPlay} onClick={restart}>
          <img src="/icons/xp/ie-refresh.png" width={16} height={16} alt="" draggable={false} />
          Reiniciar
        </button>
        <button type="button" disabled={!canPlay} onClick={fullscreen}>
          Tela cheia
        </button>
        {game?.saves && (
          <button
            type="button"
            onClick={() => {
              void exportGameSave(game.id, game.title).catch((err: unknown) =>
                setStatus(err instanceof Error ? err.message : 'Falha ao exportar o save'),
              )
            }}
          >
            Exportar save
          </button>
        )}
        {game?.sourceUrl && (
          <button type="button" onClick={() => window.open(game.sourceUrl, '_blank', 'noopener,noreferrer')}>
            Janela externa
          </button>
        )}
      </div>
      {game?.windowsInstaller && (
        <p className="emu-policy">
          Este CD é um programa Windows e não abre sozinho. Este atalho não inicia o ReactOS. Para executar SETUP.EXE, anexe na biblioteca um disco Windows que você possui.
        </p>
      )}
      {game?.format === 'reactos' && <p className="emu-policy">ReactOS nesta janela. Dentro da tela, o cursor acompanha o mouse.</p>}
      {game?.limitations && !game.windowsInstaller && game.format !== 'reactos' && <p className="emu-policy">{game.limitations}</p>}
      {canPlay && game && (
        <iframe
          key={frameKey}
          ref={frame}
          title={game.title}
          className="emu-frame"
          tabIndex={0}
          src={playerRuntimeUrl(game)}
          allow="autoplay; fullscreen; gamepad; keyboard-map"
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-fullscreen allow-popups allow-popups-to-escape-sandbox"
          onLoad={focusFrame}
        />
      )}
      <div className="emu-status status-bar">
        <p className="status-bar-field">{game?.title ?? 'Jogador'}</p>
        <p className="status-bar-field">{status}</p>
      </div>
    </div>
  )
}
