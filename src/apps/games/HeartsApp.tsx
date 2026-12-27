import { useEffect, useState } from 'react'
import { loadScore, recordScore } from '../scores'
import { sounds } from '../../shared/audio'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'
import { CardView } from './cards/CardView'
import { confirmPass, legalCards, newHearts, nextHand, playAiUntilHuman, playCard, type HeartsState } from './hearts/engine'
import './xp-games.css'

const SEATS = ['Você', 'Oeste', 'Norte', 'Leste']
const PASS_LABEL = { left: 'Passar à esquerda', right: 'Passar à direita', across: 'Passar à frente', hold: 'Sem passar' }

export function HeartsApp({ windowId }: AppLaunchContext) {
  const [game, setGame] = useState<HeartsState>(() => playAiUntilHuman(newHearts()))
  const [handIndex, setHandIndex] = useState(0)
  const [about, setAbout] = useState(false)
  const [wins, setWins] = useState(0)

  useEffect(() => {
    void loadScore('hearts').then((score) => setWins(score?.wins ?? 0))
  }, [])

  const start = () => {
    setHandIndex(0)
    setGame(playAiUntilHuman(newHearts()))
    sounds.card()
  }

  const togglePass = (id: string) => {
    if (game.phase !== 'pass') return
    setGame((current) => {
      const has = current.passPick.includes(id)
      const passPick = has ? current.passPick.filter((item) => item !== id) : current.passPick.length < 3 ? [...current.passPick, id] : current.passPick
      return { ...current, passPick }
    })
  }

  const sendPass = () => {
    const picks = game.hands[0].filter((card) => game.passPick.includes(card.id))
    const next = confirmPass(game, picks)
    if (!next) return
    sounds.card()
    setGame(playAiUntilHuman(next))
  }

  const play = (id: string) => {
    const next = playCard(game, 0, id)
    if (!next) return
    sounds.card()
    const after = playAiUntilHuman(next)
    setGame(after)
    if (after.phase === 'game-over') {
      const won = after.scores[0] === Math.min(...after.scores)
      if (won) sounds.gameWin()
      void recordScore('hearts', after.scores[0], won, false).then((score) => setWins(score.wins))
    }
  }

  const continueHand = () => {
    const nextIndex = handIndex + 1
    setHandIndex(nextIndex)
    setGame(playAiUntilHuman(nextHand(game, nextIndex)))
    sounds.card()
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
  }, [])

  const legal = new Set(game.phase === 'play' && game.turn === 0 ? legalCards(game, 0).map((card) => card.id) : [])
  const trickAt = (player: number) => game.trick.find((item) => item.player === player)?.card

  return (
    <div className="app-xp-game app-hearts">
      <MenuBar
        menus={[
          {
            label: 'Jogo',
            items: [
              { label: 'Novo jogo', shortcut: 'F2', onClick: start },
              { separator: true, label: '' },
              { label: 'Sair', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          { label: 'Ajuda', items: [{ label: 'Sobre Copas...', onClick: () => setAbout(true) }] },
        ]}
      />
      <div className="xp-felt">
        <div className="xp-trick">
          <div />
          <div className="xp-seat">{SEATS[2]} {game.hands[2].length}{trickAt(2) && <CardView card={trickAt(2)!} style={{ position: 'relative' }} />}</div>
          <div />
          <div className="xp-seat">{SEATS[1]} {game.hands[1].length}{trickAt(1) && <CardView card={trickAt(1)!} style={{ position: 'relative' }} />}</div>
          <div className="xp-seat">{trickAt(0) && <CardView card={trickAt(0)!} style={{ position: 'relative' }} />}</div>
          <div className="xp-seat">{SEATS[3]} {game.hands[3].length}{trickAt(3) && <CardView card={trickAt(3)!} style={{ position: 'relative' }} />}</div>
          <div />
          <div className="xp-seat">{SEATS[0]}</div>
          <div />
        </div>
        {game.phase === 'pass' && (
          <div className="xp-pass-bar">
            <span>{PASS_LABEL[game.passDir]} — {game.passPick.length}/3</span>
            <button type="button" disabled={game.passPick.length !== 3} onClick={sendPass}>Passar</button>
          </div>
        )}
        {(game.phase === 'hand-over' || game.phase === 'game-over') && (
          <div className="xp-pass-bar">
            <span>{game.message} {game.handScores.map((score, i) => `${SEATS[i]} ${score}`).join(' · ')}</span>
            <button type="button" onClick={game.phase === 'game-over' ? start : continueHand}>{game.phase === 'game-over' ? 'Novo jogo' : 'Próxima mão'}</button>
          </div>
        )}
        <div className="xp-hand">
          {game.hands[0].map((card) => (
            <CardView
              key={card.id}
              card={card}
              selected={game.passPick.includes(card.id)}
              onClick={() => (game.phase === 'pass' ? togglePass(card.id) : legal.has(card.id) && play(card.id))}
            />
          ))}
        </div>
      </div>
      <div className="xp-status">
        <span>{game.message}</span>
        <span>{SEATS.map((name, i) => `${name}: ${game.scores[i]}`).join('  ')}</span>
      </div>
      {about && (
        <div className="xp-dialog" role="dialog" aria-label="Sobre Copas">
          <p>Copas</p>
          <p>Evite copas e a dama de espadas. Quem fizer menos pontos vence. A partida termina em 100.</p>
          <p>Vitórias: {wins}</p>
          <button type="button" onClick={() => setAbout(false)}>OK</button>
        </div>
      )}
    </div>
  )
}
