import { makeDeck, shuffle, type Card, type Suit } from '../cards/model'

export type SpiderLevel = 1 | 2 | 4

export interface SpiderState {
  level: SpiderLevel
  tableau: Card[][]
  stock: Card[]
  foundations: Card[][]
  moves: number
  won: boolean
}

function suitsFor(level: SpiderLevel): Suit[] {
  if (level === 1) return ['s']
  if (level === 2) return ['s', 'h']
  return ['c', 'd', 'h', 's']
}

function copiesFor(level: SpiderLevel): number {
  if (level === 1) return 8
  if (level === 2) return 4
  return 2
}

export function newSpider(level: SpiderLevel = 1): SpiderState {
  const deck = shuffle(makeDeck(copiesFor(level), suitsFor(level))).map((card) => ({ ...card, faceUp: false }))
  const tableau: Card[][] = Array.from({ length: 10 }, () => [])
  for (let i = 0; i < 54; i += 1) {
    tableau[i % 10].push(deck[i])
  }
  for (const pile of tableau) {
    if (pile.length) pile[pile.length - 1].faceUp = true
  }
  return {
    level,
    tableau,
    stock: deck.slice(54),
    foundations: [],
    moves: 0,
    won: false,
  }
}

export function isSpiderRun(cards: Card[]): boolean {
  if (cards.length === 0 || cards.some((card) => !card.faceUp)) return false
  for (let i = 1; i < cards.length; i += 1) {
    if (cards[i - 1].suit !== cards[i].suit || cards[i - 1].rank !== cards[i].rank + 1) return false
  }
  return true
}

function clone(state: SpiderState): SpiderState {
  return {
    level: state.level,
    tableau: state.tableau.map((pile) => pile.map((card) => ({ ...card }))),
    stock: state.stock.map((card) => ({ ...card })),
    foundations: state.foundations.map((pile) => pile.map((card) => ({ ...card }))),
    moves: state.moves,
    won: state.won,
  }
}

function reveal(pile: Card[]): void {
  if (pile.length && !pile[pile.length - 1].faceUp) pile[pile.length - 1].faceUp = true
}

function collect(state: SpiderState): void {
  for (const pile of state.tableau) {
    if (pile.length < 13) continue
    const run = pile.slice(-13)
    if (run[0].rank === 13 && isSpiderRun(run)) {
      state.foundations.push(pile.splice(-13).map((card) => ({ ...card, faceUp: true })))
      reveal(pile)
    }
  }
  state.won = state.foundations.length === 8
}

export function canMoveSpider(state: SpiderState, fromCol: number, fromIndex: number, toCol: number): boolean {
  if (fromCol === toCol) return false
  const moving = state.tableau[fromCol].slice(fromIndex)
  if (!isSpiderRun(moving)) return false
  const dest = state.tableau[toCol].at(-1)
  if (!dest) return true
  return dest.faceUp && dest.rank === moving[0].rank + 1
}

export function moveSpider(state: SpiderState, fromCol: number, fromIndex: number, toCol: number): SpiderState | null {
  if (!canMoveSpider(state, fromCol, fromIndex, toCol)) return null
  const next = clone(state)
  const moving = next.tableau[fromCol].splice(fromIndex)
  next.tableau[toCol].push(...moving)
  reveal(next.tableau[fromCol])
  next.moves += 1
  collect(next)
  return next
}

export function canDealSpider(state: SpiderState): boolean {
  return state.stock.length >= 10 && state.tableau.every((pile) => pile.length > 0)
}

export function dealSpider(state: SpiderState): SpiderState | null {
  if (!canDealSpider(state)) return null
  const next = clone(state)
  for (let col = 0; col < 10; col += 1) {
    const card = next.stock.shift()
    if (!card) break
    next.tableau[col].push({ ...card, faceUp: true })
  }
  next.moves += 1
  collect(next)
  return next
}
