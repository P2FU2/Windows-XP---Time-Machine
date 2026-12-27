import { makeDeck, shuffle, type Card } from '../cards/model'

export type HeartsPhase = 'pass' | 'play' | 'hand-over' | 'game-over'
export type PassDir = 'left' | 'right' | 'across' | 'hold'

export interface HeartsState {
  phase: HeartsPhase
  passDir: PassDir
  hands: Card[][]
  taken: Card[][]
  trick: { player: number; card: Card }[]
  lead: number
  turn: number
  heartsBroken: boolean
  scores: number[]
  handScores: number[]
  tricksPlayed: number
  passPick: string[]
  message: string
}

const PASS_CYCLE: PassDir[] = ['left', 'right', 'across', 'hold']

function clone(state: HeartsState): HeartsState {
  return {
    ...state,
    hands: state.hands.map((hand) => hand.map((card) => ({ ...card }))),
    taken: state.taken.map((pile) => pile.map((card) => ({ ...card }))),
    trick: state.trick.map((item) => ({ player: item.player, card: { ...item.card } })),
    scores: [...state.scores],
    handScores: [...state.handScores],
    passPick: [...state.passPick],
  }
}

function sortHand(hand: Card[]): Card[] {
  const order = { c: 0, d: 1, s: 2, h: 3 }
  return [...hand].sort((a, b) => order[a.suit] - order[b.suit] || a.rank - b.rank)
}

export function cardPoints(card: Card): number {
  if (card.suit === 'h') return 1
  if (card.suit === 's' && card.rank === 12) return 13
  return 0
}

export function newHearts(scores = [0, 0, 0, 0], handIndex = 0): HeartsState {
  const deck = shuffle(makeDeck()).map((card) => ({ ...card, faceUp: true }))
  const hands = [0, 1, 2, 3].map((player) => sortHand(deck.slice(player * 13, player * 13 + 13)))
  const passDir = PASS_CYCLE[handIndex % 4]
  return {
    phase: passDir === 'hold' ? 'play' : 'pass',
    passDir,
    hands,
    taken: [[], [], [], []],
    trick: [],
    lead: hands.findIndex((hand) => hand.some((card) => card.suit === 'c' && card.rank === 2)),
    turn: hands.findIndex((hand) => hand.some((card) => card.suit === 'c' && card.rank === 2)),
    heartsBroken: false,
    scores,
    handScores: [0, 0, 0, 0],
    tricksPlayed: 0,
    passPick: [],
    message: passDir === 'hold' ? 'Sem passar cartas. O 2 de paus começa.' : 'Escolha 3 cartas para passar.',
  }
}

function passTarget(player: number, dir: PassDir): number {
  if (dir === 'left') return (player + 1) % 4
  if (dir === 'right') return (player + 3) % 4
  if (dir === 'across') return (player + 2) % 4
  return player
}

function aiPass(hand: Card[]): Card[] {
  const ranked = [...hand].sort((a, b) => {
    const danger = (card: Card) => (card.suit === 's' && card.rank >= 12 ? 40 + card.rank : card.suit === 'h' ? 20 + card.rank : card.rank)
    return danger(b) - danger(a)
  })
  return ranked.slice(0, 3)
}

export function confirmPass(state: HeartsState, picks: Card[]): HeartsState | null {
  if (state.phase !== 'pass' || picks.length !== 3) return null
  const next = clone(state)
  const outgoing = [picks, aiPass(next.hands[1]), aiPass(next.hands[2]), aiPass(next.hands[3])]
  const incoming: Card[][] = [[], [], [], []]
  outgoing.forEach((cards, player) => {
    incoming[passTarget(player, next.passDir)].push(...cards)
    next.hands[player] = next.hands[player].filter((card) => !cards.some((item) => item.id === card.id))
  })
  next.hands = next.hands.map((hand, player) => sortHand([...hand, ...incoming[player]]))
  next.phase = 'play'
  next.lead = next.hands.findIndex((hand) => hand.some((card) => card.suit === 'c' && card.rank === 2))
  next.turn = next.lead
  next.passPick = []
  next.message = 'O 2 de paus começa a primeira vaza.'
  return next
}

function hasSuit(hand: Card[], suit: Card['suit']): boolean {
  return hand.some((card) => card.suit === suit)
}

export function legalCards(state: HeartsState, player: number): Card[] {
  const hand = state.hands[player]
  if (state.trick.length === 0) {
    if (state.tricksPlayed === 0) return hand.filter((card) => card.suit === 'c' && card.rank === 2)
    if (!state.heartsBroken) {
      const nonHearts = hand.filter((card) => card.suit !== 'h')
      return nonHearts.length ? nonHearts : hand
    }
    return hand
  }
  const leadSuit = state.trick[0].card.suit
  if (hasSuit(hand, leadSuit)) return hand.filter((card) => card.suit === leadSuit)
  if (state.tricksPlayed === 0) {
    const safe = hand.filter((card) => cardPoints(card) === 0)
    return safe.length ? safe : hand
  }
  return hand
}

function winnerOf(trick: { player: number; card: Card }[]): number {
  const lead = trick[0].card.suit
  return trick.filter((item) => item.card.suit === lead).sort((a, b) => b.card.rank - a.card.rank)[0].player
}

function finishHand(state: HeartsState): HeartsState {
  const raw = state.taken.map((pile) => pile.reduce((sum, card) => sum + cardPoints(card), 0))
  const moon = raw.findIndex((score) => score === 26)
  const handScores = moon >= 0 ? raw.map((_, player) => (player === moon ? 0 : 26)) : raw
  const scores = state.scores.map((score, player) => score + handScores[player])
  const over = scores.some((score) => score >= 100)
  return {
    ...state,
    phase: over ? 'game-over' : 'hand-over',
    handScores,
    scores,
    message: over
      ? `Fim de jogo. ${scores.indexOf(Math.min(...scores)) === 0 ? 'Você venceu.' : 'Outro jogador fez menos pontos.'}`
      : moon >= 0
        ? 'Lua! 26 pontos para os outros.'
        : 'Fim da mão.',
  }
}

export function playCard(state: HeartsState, player: number, cardId: string): HeartsState | null {
  if (state.phase !== 'play' || state.turn !== player) return null
  const card = legalCards(state, player).find((item) => item.id === cardId)
  if (!card) return null
  const next = clone(state)
  next.hands[player] = next.hands[player].filter((item) => item.id !== cardId)
  next.trick.push({ player, card })
  if (card.suit === 'h') next.heartsBroken = true
  if (next.trick.length < 4) {
    next.turn = (player + 1) % 4
    next.message = next.turn === 0 ? 'Sua vez.' : 'Aguardando os outros jogadores.'
    return next
  }
  const winner = winnerOf(next.trick)
  next.taken[winner].push(...next.trick.map((item) => item.card))
  next.tricksPlayed += 1
  next.trick = []
  next.lead = winner
  next.turn = winner
  if (next.tricksPlayed === 13) return finishHand(next)
  next.message = winner === 0 ? 'Você fez a vaza.' : 'Outro jogador fez a vaza.'
  return next
}

export function aiChoose(state: HeartsState, player: number): Card {
  const legal = legalCards(state, player)
  const dump = [...legal].sort((a, b) => cardPoints(b) - cardPoints(a) || b.rank - a.rank)
  if (state.trick.length && !hasSuit(state.hands[player], state.trick[0].card.suit)) return dump[0]
  return [...legal].sort((a, b) => a.rank - b.rank)[0]
}

export function playAiUntilHuman(state: HeartsState): HeartsState {
  let next = state
  while (next.phase === 'play' && next.turn !== 0) {
    const choice = aiChoose(next, next.turn)
    const played = playCard(next, next.turn, choice.id)
    if (!played) break
    next = played
  }
  return next
}

export function nextHand(state: HeartsState, handIndex: number): HeartsState {
  if (state.phase === 'game-over') return newHearts()
  return newHearts(state.scores, handIndex)
}
