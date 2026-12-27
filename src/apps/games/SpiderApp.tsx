import { useEffect, useState } from 'react'
import { loadScore, recordScore } from '../scores'
import { sounds } from '../../shared/audio'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'
import { CardView } from './cards/CardView'
import { canDealSpider, dealSpider, isSpiderRun, moveSpider, newSpider, type SpiderLevel, type SpiderState } from './spider/engine'
import './xp-games.css'

export function SpiderApp({ windowId }: AppLaunchContext) {
  const [level, setLevel] = useState<SpiderLevel>(1)
  const [game, setGame] = useState<SpiderState>(() => newSpider(1))
  const [selected, setSelected] = useState<{ col: number; index: number } | null>(null)
  const [about, setAbout] = useState(false)
  const [wins, setWins] = useState(0)

  useEffect(() => {
    void loadScore('spider').then((score) => setWins(score?.wins ?? 0))
  }, [])

  const start = (nextLevel = level) => {
    setLevel(nextLevel)
    setGame(newSpider(nextLevel))
    setSelected(null)
    sounds.card()
  }

  const after = (next: SpiderState | null) => {
    if (!next) return
    sounds.card()
    setGame(next)
    setSelected(null)
    if (next.won) {
      sounds.gameWin()
      void recordScore('spider', 1, true).then((score) => setWins(score.wins))
    }
  }

  const clickCard = (col: number, index: number) => {
    const pile = game.tableau[col]
    if (!pile[index]?.faceUp) return
    if (selected) {
      if (selected.col === col && selected.index === index) {
        setSelected(null)
        return
      }
      const moved = moveSpider(game, selected.col, selected.index, col)
      if (moved) after(moved)
      else if (isSpiderRun(pile.slice(index))) setSelected({ col, index })
      else setSelected(null)
      return
    }
    if (isSpiderRun(pile.slice(index))) setSelected({ col, index })
  }

  const clickEmpty = (col: number) => {
    if (!selected) return
    after(moveSpider(game, selected.col, selected.index, col))
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F2') {
        event.preventDefault()
        start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [level])

  return (
    <div className="app-xp-game app-spider">
      <MenuBar
        menus={[
          {
            label: 'Jogo',
            items: [
              { label: 'Distribuir', shortcut: 'F2', onClick: () => start() },
              { separator: true, label: '' },
              { label: 'Um naipe', checked: level === 1, onClick: () => start(1) },
              { label: 'Dois naipes', checked: level === 2, onClick: () => start(2) },
              { label: 'Quatro naipes', checked: level === 4, onClick: () => start(4) },
              { separator: true, label: '' },
              { label: 'Sair', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          { label: 'Ajuda', items: [{ label: 'Sobre Spider...', onClick: () => setAbout(true) }] },
        ]}
      />
      <div className="xp-felt">
        <div className="xp-row" style={{ justifyContent: 'space-between' }}>
          <div className="xp-row">
            {game.foundations.map((pile, index) => (
              <div key={`done-${index}`} className="xp-slot">
                <CardView card={pile[0]} />
              </div>
            ))}
          </div>
          <button
            type="button"
            className="xp-slot"
            disabled={!canDealSpider(game)}
            onClick={() => after(dealSpider(game))}
            aria-label="Distribuir do monte"
            style={{ cursor: canDealSpider(game) ? 'pointer' : 'default' }}
          >
            {game.stock.length > 0 && <span className="xp-card is-back" style={{ left: -1, top: -1 }} />}
          </button>
        </div>
        <div className="xp-tableau">
          {game.tableau.map((pile, col) => (
            <div key={`spider-${col}`} className="xp-col" onClick={() => pile.length === 0 && clickEmpty(col)}>
              {pile.length === 0 && <div className="xp-slot" />}
              {pile.map((card, index) => (
                <CardView
                  key={card.id}
                  card={card}
                  selected={!!selected && selected.col === col && index >= selected.index}
                  style={{ top: index * (card.faceUp ? 18 : 10), zIndex: index + 1 }}
                  onClick={(event) => { event.stopPropagation(); clickCard(col, index) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="xp-status">
        <span>{level === 1 ? 'Um naipe' : level === 2 ? 'Dois naipes' : 'Quatro naipes'}</span>
        <span>{game.won ? 'Você venceu.' : `Movimentos: ${game.moves}`}</span>
      </div>
      {about && (
        <div className="xp-dialog" role="dialog" aria-label="Sobre Spider">
          <p>Spider</p>
          <p>Monte sequências do rei ao ás no mesmo naipe. O monte distribui uma carta em cada coluna.</p>
          <p>Vitórias: {wins}</p>
          <button type="button" onClick={() => setAbout(false)}>OK</button>
        </div>
      )}
    </div>
  )
}
