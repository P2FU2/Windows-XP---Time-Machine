import { freecellDeal, isRed, type Card } from '../cards/model'

export interface FreecellState {
  gameNumber: number
  free: (Card | null)[]
  foundations: Card[][]
  tableau: Card[][]
  moves: number
  won: boolean
}

export type FreecellSpot =
  | { zone: 'free'; index: number }
  | { zone: 'foundation'; index: number }
  | { zone: 'tableau'; index: number; card: number }

function cloneState(state: FreecellState): FreecellState {
  return {
    gameNumber: state.gameNumber,
    free: state.free.map((card) => (card ? { ...card } : null)),
    foundations: state.foundations.map((pile) => pile.map((card) => ({ ...card }))),
    tableau: state.tableau.map((pile) => pile.map((card) => ({ ...card }))),
    moves: state.moves,
    won: state.won,
  }
}

export function newFreecell(gameNumber = Math.floor(Math.random() * 32000) + 1): FreecellState {
  return {
    gameNumber,
    free: [null, null, null, null],
    foundations: [[], [], [], []],
    tableau: freecellDeal(gameNumber),
    moves: 0,
    won: false,
  }
}

export function topCard(state: FreecellState, spot: FreecellSpot): Card | null {
  if (spot.zone === 'free') return state.free[spot.index]
  if (spot.zone === 'foundation') return state.foundations[spot.index].at(-1) ?? null
  return state.tableau[spot.index][spot.card] ?? null
}

export function isRun(cards: Card[]): boolean {
  for (let i = 1; i < cards.length; i += 1) {
    const prev = cards[i - 1]
    const next = cards[i]
    if (prev.rank !== next.rank + 1 || isRed(prev.suit) === isRed(next.suit)) return false
  }
  return true
}

function emptyFree(state: FreecellState): number {
  return state.free.filter((card) => card == null).length
}

export function maxMoveCount(state: FreecellState, toEmpty: boolean): number {
  let empties = state.tableau.filter((pile) => pile.length === 0).length
  if (toEmpty) empties = Math.max(0, empties - 1)
  return (emptyFree(state) + 1) * 2 ** empties
}

function canPlaceOnTableau(card: Card, dest: Card | undefined): boolean {
  if (!dest) return true
  return dest.rank === card.rank + 1 && isRed(dest.suit) !== isRed(card.suit)
}

function canPlaceOnFoundation(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) return card.rank === 1
  const top = pile[pile.length - 1]
  return top.suit === card.suit && top.rank + 1 === card.rank
}

export function movingCards(state: FreecellState, from: FreecellSpot): Card[] {
  if (from.zone === 'free') return state.free[from.index] ? [state.free[from.index]!] : []
  if (from.zone === 'foundation') return []
  const pile = state.tableau[from.index]
  const cards = pile.slice(from.card)
  return isRun(cards) ? cards : []
}

export function canMove(state: FreecellState, from: FreecellSpot, to: FreecellSpot): boolean {
  if (from.zone === to.zone && from.index === to.index) return false
  const cards = movingCards(state, from)
  if (cards.length === 0) return false
  if (to.zone === 'free') return cards.length === 1 && state.free[to.index] == null
  if (to.zone === 'foundation') return cards.length === 1 && canPlaceOnFoundation(cards[0], state.foundations[to.index])
  const dest = state.tableau[to.index]
  if (!canPlaceOnTableau(cards[0], dest.at(-1))) return false
  return cards.length <= maxMoveCount(state, dest.length === 0)
}

function take(state: FreecellState, from: FreecellSpot): Card[] {
  if (from.zone === 'free') {
    const card = state.free[from.index]
    state.free[from.index] = null
    return card ? [card] : []
  }
  if (from.zone !== 'tableau') return []
  return state.tableau[from.index].splice(from.card)
}

function put(state: FreecellState, to: FreecellSpot, cards: Card[]): void {
  if (to.zone === 'free') state.free[to.index] = cards[0] ?? null
  else if (to.zone === 'foundation') state.foundations[to.index].push(...cards)
  else state.tableau[to.index].push(...cards)
}

export function applyMove(state: FreecellState, from: FreecellSpot, to: FreecellSpot): FreecellState | null {
  if (!canMove(state, from, to)) return null
  const next = cloneState(state)
  const cards = take(next, from)
  put(next, to, cards)
  next.moves += 1
  next.won = next.foundations.every((pile) => pile.length === 13)
  return next
}

export function autoFoundation(state: FreecellState, from: FreecellSpot): FreecellState | null {
  const cards = movingCards(state, from)
  if (cards.length !== 1) return null
  for (let index = 0; index < 4; index += 1) {
    const moved = applyMove(state, from, { zone: 'foundation', index })
    if (moved) return moved
  }
  return null
}

export function findFoundationMove(state: FreecellState): { from: FreecellSpot; to: FreecellSpot } | null {
  const spots: FreecellSpot[] = [
    ...state.free.flatMap((card, index) => (card ? [{ zone: 'free' as const, index }] : [])),
    ...state.tableau.flatMap((pile, index) => (pile.length ? [{ zone: 'tableau' as const, index, card: pile.length - 1 }] : [])),
  ]
  for (const from of spots) {
    const card = topCard(state, from)
    if (!card) continue
    const safe = card.rank <= 2 || state.foundations.every((pile) => pile.length >= card.rank - 1 || pile[0]?.suit === card.suit)
    if (!safe && card.rank > 2) continue
    for (let index = 0; index < 4; index += 1) {
      const to: FreecellSpot = { zone: 'foundation', index }
      if (canMove(state, from, to)) return { from, to }
    }
  }
  return null
}
