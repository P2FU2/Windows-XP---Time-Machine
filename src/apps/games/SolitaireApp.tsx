import { useEffect, useRef, useState } from 'react'
import { loadScore, recordScore } from '../scores'
import { sounds } from '../../shared/audio'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'
import { mountSolitaire, type SolitaireHandle } from './solitaire/engine'
import './solitaire/solitaire.css'

export function SolitaireApp({ windowId }: AppLaunchContext) {
  const rootRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<SolitaireHandle | null>(null)
  const [best, setBest] = useState<number | null>(null)
  const [about, setAbout] = useState(false)

  useEffect(() => {
    void loadScore('solitaire').then((score) => setBest(score?.wins ?? score?.best ?? null))
  }, [])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const game = mountSolitaire(root, {
      onDeal: () => sounds.card(),
      onMove: () => sounds.card(),
      onWin: () => {
        sounds.gameWin()
        void recordScore('solitaire', 1, true).then((score) => setBest(score.wins))
      },
    })
    gameRef.current = game
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F2') {
        event.preventDefault()
        game.reset()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      game.destroy()
      gameRef.current = null
    }
  }, [])

  return (
    <div className="app-solitaire" ref={rootRef}>
      <MenuBar
        menus={[
          {
            label: 'Jogo',
            items: [
              { label: 'Distribuir (F2)', onClick: () => gameRef.current?.reset() },
              { separator: true, label: '' },
              { label: 'Sair', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          {
            label: 'Ajuda',
            items: [{ label: 'Sobre Paciência...', onClick: () => setAbout(true) }],
          },
        ]}
      />
      <div className="js-solitaire" id="js-solitaire">
        <div className="size-limit">
          <div className="upper" id="js-upper">
            <div id="js-deck-pile" className="deck__pile upper__spacer" />
            <div id="js-deck-deal" className="deck__deal upper__spacer" />
            <div className="upper__spacer" />
          </div>
          <div id="js-board" className="board-deck" />
        </div>
      </div>
      {about && (
        <div className="solitaire-about" role="dialog" aria-label="Sobre Paciência">
          <p>Paciência</p>
          <p>Jogo baseado no JavaScript Solitaire de Radovan Janjic, licença MIT.</p>
          <p>Vitórias: {best ?? 0}</p>
          <button type="button" onClick={() => setAbout(false)}>
            OK
          </button>
        </div>
      )}
    </div>
  )
}
