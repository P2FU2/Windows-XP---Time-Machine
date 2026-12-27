import { describe, expect, it } from 'vitest'
import { freecellDeal, RANKS, SUIT_MARK } from './cards/model'
import { applyMove, newFreecell } from './freecell/engine'
import { confirmPass, legalCards, newHearts, playCard } from './hearts/engine'
import { canDealSpider, dealSpider, newSpider } from './spider/engine'
import { launchBall, newPinball, stepPinball } from './pinball/engine'

describe('jogos clássicos recriados', () => {
  it('distribui o Freecell número 1 no padrão Microsoft', () => {
    const columns = freecellDeal(1)
    expect(columns).toHaveLength(8)
    expect(columns.map((pile) => pile.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6])
    const first = columns.map((pile) => `${RANKS[pile[0].rank]}${SUIT_MARK[pile[0].suit]}`)
    expect(first).toEqual(['J♦', '2♦', '9♥', 'J♣', '5♦', '7♥', '7♣', '5♥'])
    const game = newFreecell(1)
    expect(game.tableau.flat()).toHaveLength(52)
    expect(game.free.every((cell) => cell == null)).toBe(true)
  })

  it('move uma carta do Freecell para uma célula livre', () => {
    const game = newFreecell(1)
    const top = game.tableau[0].length - 1
    const moved = applyMove(game, { zone: 'tableau', index: 0, card: top }, { zone: 'free', index: 0 })
    expect(moved?.free[0]?.id).toBe(game.tableau[0][top].id)
    expect(moved?.tableau[0]).toHaveLength(6)
  })

  it('distribui o Spider com 54 cartas na mesa e 50 no monte', () => {
    const game = newSpider(1)
    expect(game.tableau.flat()).toHaveLength(54)
    expect(game.stock).toHaveLength(50)
    expect(game.tableau.every((pile) => pile.at(-1)?.faceUp)).toBe(true)
    expect(canDealSpider(game)).toBe(true)
    const dealt = dealSpider(game)
    expect(dealt?.tableau.flat()).toHaveLength(64)
    expect(dealt?.stock).toHaveLength(40)
  })

  it('obriga o 2 de paus na primeira vaza de Copas', () => {
    let game = newHearts()
    if (game.phase === 'pass') {
      game = confirmPass(game, game.hands[0].slice(0, 3))!
    }
    const starter = game.lead
    const legal = legalCards(game, starter)
    expect(legal).toHaveLength(1)
    expect(legal[0].suit).toBe('c')
    expect(legal[0].rank).toBe(2)
    const played = playCard(game, starter, legal[0].id)
    expect(played?.trick).toHaveLength(1)
  })

  it('lança a bola do Pinball e reduz as bolas ao cair', () => {
    const ready = newPinball()
    expect(ready.balls).toBe(3)
    const launched = launchBall({ ...ready, plunger: 1 })
    expect(launched.launched).toBe(true)
    expect(launched.ball?.vy).toBeLessThan(0)
    const fallen = stepPinball({ ...launched, inLane: false, ball: { x: 160, y: 700, vx: 0, vy: 80 } }, 0.016)
    expect(fallen.balls).toBe(2)
    expect(fallen.launched).toBe(false)
  })
})
