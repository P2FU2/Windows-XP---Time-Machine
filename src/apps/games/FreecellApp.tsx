import { useEffect, useMemo, useState } from 'react'
import { loadScore, recordScore } from '../scores'
import { sounds } from '../../shared/audio'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'
import { CardView } from './cards/CardView'
import {
  applyMove,
  autoFoundation,
  findFoundationMove,
  movingCards,
  newFreecell,
  type FreecellSpot,
  type FreecellState,
} from './freecell/engine'
import './xp-games.css'

function sameSpot(a: FreecellSpot | null, b: FreecellSpot): boolean {
  return !!a && a.zone === b.zone && a.index === b.index && (a.zone !== 'tableau' || b.zone !== 'tableau' || a.card === b.card)
}

export function FreecellApp({ windowId }: AppLaunchContext) {
  const [game, setGame] = useState<FreecellState>(() => newFreecell())
  const [selected, setSelected] = useState<FreecellSpot | null>(null)
  const [pickOpen, setPickOpen] = useState(false)
  const [pickValue, setPickValue] = useState('')
  const [about, setAbout] = useState(false)
  const [wins, setWins] = useState(0)

  useEffect(() => {
    void loadScore('freecell').then((score) => setWins(score?.wins ?? 0))
  }, [])

  const deal = (gameNumber?: number) => {
    setGame(newFreecell(gameNumber))
    setSelected(null)
    sounds.card()
  }

  const finishIfWon = (next: FreecellState) => {
    setGame(next)
    setSelected(null)
    if (next.won) {
      sounds.gameWin()
      void recordScore('freecell', 1, true).then((score) => setWins(score.wins))
    }
  }

  const tryMove = (to: FreecellSpot) => {
    if (!selected) return
    const moved = applyMove(game, selected, to)
    if (!moved) {
      setSelected(null)
      return
    }
    sounds.card()
    let next = moved
    let auto = findFoundationMove(next)
    while (auto) {
      const stepped = applyMove(next, auto.from, auto.to)
      if (!stepped) break
      next = stepped
      auto = findFoundationMove(next)
    }
    finishIfWon(next)
  }

  const clickSpot = (spot: FreecellSpot) => {
    if (selected) {
      if (sameSpot(selected, spot)) {
        setSelected(null)
        return
      }
      tryMove(spot)
      return
    }
    if (movingCards(game, spot).length) setSelected(spot)
  }

  const dbl = (spot: FreecellSpot) => {
    const moved = autoFoundation(game, spot)
    if (moved) {
      sounds.card()
      finishIfWon(moved)
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F2') {
        event.preventDefault()
        deal()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const selectedIds = useMemo(() => new Set(selected ? movingCards(game, selected).map((card) => card.id) : []), [game, selected])

  return (
    <div className="app-xp-game app-freecell">
      <MenuBar
        menus={[
          {
            label: 'Jogo',
            items: [
              { label: 'Novo jogo', shortcut: 'F2', onClick: () => deal() },
              { label: 'Selecionar jogo...', onClick: () => { setPickValue(String(game.gameNumber)); setPickOpen(true) } },
              { separator: true, label: '' },
              { label: 'Sair', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          { label: 'Ajuda', items: [{ label: 'Sobre Freecell...', onClick: () => setAbout(true) }] },
        ]}
      />
      <div className="xp-felt">
        <div className="xp-row" style={{ justifyContent: 'space-between' }}>
          <div className="xp-row">
            {game.free.map((card, index) => (
              <div key={`free-${index}`} className="xp-slot" onClick={() => clickSpot({ zone: 'free', index })}>
                {card && (
                  <CardView
                    card={card}
                    selected={selectedIds.has(card.id)}
                    onClick={(event) => { event.stopPropagation(); clickSpot({ zone: 'free', index }) }}
                    onDoubleClick={(event) => { event.stopPropagation(); dbl({ zone: 'free', index }) }}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="xp-row">
            {game.foundations.map((pile, index) => (
              <div key={`found-${index}`} className="xp-slot" onClick={() => clickSpot({ zone: 'foundation', index })}>
                {pile.at(-1) && <CardView card={pile.at(-1)!} />}
              </div>
            ))}
          </div>
        </div>
        <div className="xp-tableau">
          {game.tableau.map((pile, index) => (
            <div key={`col-${index}`} className="xp-col" onClick={() => clickSpot({ zone: 'tableau', index, card: Math.max(0, pile.length - 1) })}>
              {pile.length === 0 && <div className="xp-slot" />}
              {pile.map((card, cardIndex) => (
                <CardView
                  key={card.id}
                  card={card}
                  selected={selectedIds.has(card.id)}
                  style={{ top: cardIndex * 20, zIndex: cardIndex + 1 }}
                  onClick={(event) => { event.stopPropagation(); clickSpot({ zone: 'tableau', index, card: cardIndex }) }}
                  onDoubleClick={(event) => { event.stopPropagation(); dbl({ zone: 'tableau', index, card: cardIndex }) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="xp-status">
        <span>Jogo #{game.gameNumber}</span>
        <span>{game.won ? 'Você venceu.' : `Movimentos: ${game.moves}`}</span>
      </div>
      {pickOpen && (
        <div className="xp-dialog" role="dialog" aria-label="Selecionar jogo">
          <p>Número do jogo:</p>
          <input value={pickValue} onChange={(event) => setPickValue(event.target.value)} />
          <div className="xp-dialog-actions">
            <button type="button" onClick={() => { const n = Number(pickValue); if (n > 0) deal(n); setPickOpen(false) }}>OK</button>
            <button type="button" onClick={() => setPickOpen(false)}>Cancelar</button>
          </div>
        </div>
      )}
      {about && (
        <div className="xp-dialog" role="dialog" aria-label="Sobre Freecell">
          <p>Freecell</p>
          <p>Monte as quatro fundações do ás ao rei. As células livres guardam uma carta cada.</p>
          <p>Vitórias: {wins}</p>
          <button type="button" onClick={() => setAbout(false)}>OK</button>
        </div>
      )}
    </div>
  )
}
