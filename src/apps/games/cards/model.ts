export type Suit = 'c' | 'd' | 'h' | 's'

export interface Card {
  id: string
  suit: Suit
  rank: number
  faceUp: boolean
}

export const SUITS: Suit[] = ['c', 'd', 'h', 's']
export const SUIT_MARK: Record<Suit, string> = { c: '♣', d: '♦', h: '♥', s: '♠' }
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export function isRed(suit: Suit): boolean {
  return suit === 'd' || suit === 'h'
}

export function cardLabel(card: Card): string {
  return `${RANKS[card.rank]}${SUIT_MARK[card.suit]}`
}

export function makeDeck(copies = 1, suits: Suit[] = SUITS): Card[] {
  const cards: Card[] = []
  for (let copy = 0; copy < copies; copy += 1) {
    for (const suit of suits) {
      for (let rank = 1; rank <= 13; rank += 1) {
        cards.push({ id: `${copy}-${suit}-${rank}-${cards.length}`, suit, rank, faceUp: false })
      }
    }
  }
  return cards
}

export function shuffle<T>(list: T[], random = Math.random): T[] {
  const next = [...list]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const current = next[i]
    next[i] = next[j]
    next[j] = current
  }
  return next
}

export function microsoftRand(seed: number): { next: () => number; seed: () => number } {
  let state = seed >>> 0
  return {
    next: () => {
      state = (Math.imul(state, 214013) + 2531011) & 0x7fffffff
      return (state >>> 16) & 0x7fff
    },
    seed: () => state,
  }
}

export function freecellDeal(gameNumber: number): Card[][] {
  const deck = Array.from({ length: 52 }, (_, index) => index)
  const rng = microsoftRand(gameNumber)
  const drawn: number[] = []
  let left = 52
  while (left > 0) {
    const index = rng.next() % left
    drawn.push(deck[index])
    deck[index] = deck[left - 1]
    left -= 1
  }
  const columns: Card[][] = Array.from({ length: 8 }, () => [])
  drawn.forEach((value, index) => {
    const rank = Math.floor(value / 4) + 1
    const suit = SUITS[value % 4]
    columns[index % 8].push({ id: `fc-${gameNumber}-${value}`, suit, rank, faceUp: true })
  })
  return columns
}

export function cloneCard(card: Card, faceUp = card.faceUp): Card {
  return { ...card, faceUp }
}
