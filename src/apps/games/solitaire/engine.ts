type Suit = 'c' | 'd' | 'h' | 's'
type PileName = 'desk' | 'finish' | 'deal'

interface CardState {
  el: HTMLDivElement
  type: Suit
  number: number
  facingUp: boolean
}

interface PileState {
  el: HTMLDivElement
  cards: number[]
}

interface Location {
  location: PileName
  pile: number | 'deal' | 'pile'
  index: number
}

interface Destination {
  el: HTMLElement
  target: { dest: PileName; pile: number | 'deal' | 'pile'; card: number }
  offset?: { top: number; left: number; width: number; height: number }
}

const SUITS: Suit[] = ['c', 'd', 'h', 's']
const COLORS: Record<Suit, number> = { c: 0, d: 1, h: 1, s: 0 }
const SUIT_MARK: Record<Suit, string> = { c: '♣', d: '♦', h: '♥', s: '♠' }
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export interface SolitaireHandle {
  reset: () => void
  destroy: () => void
}

function shuffleInPlace(list: CardState[]): void {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const current = list[i]
    list[i] = list[j]
    list[j] = current
  }
}

function paintCard(el: HTMLDivElement, type: Suit, number: number): void {
  const rank = RANKS[number]
  const mark = SUIT_MARK[type]
  el.dataset.suit = type
  el.dataset.rank = rank
  el.classList.toggle('red', COLORS[type] === 1)
  el.replaceChildren()
  const top = document.createElement('span')
  top.className = 'card-corner'
  top.append(rank, document.createElement('br'), mark)
  const bottom = document.createElement('span')
  bottom.className = 'card-corner bottom'
  bottom.append(rank, document.createElement('br'), mark)
  el.append(top, bottom)
  if (number >= 11) {
    const court = document.createElement('span')
    court.className = 'card-court'
    court.textContent = rank
    el.append(court)
  } else {
    const pip = document.createElement('span')
    pip.className = 'card-pip'
    pip.textContent = mark
    el.append(pip)
  }
}

export function mountSolitaire(
  root: HTMLElement,
  hooks: { onDeal?: () => void; onMove?: () => void; onWin?: () => void } = {},
): SolitaireHandle {
  const gameEl = root.querySelector<HTMLElement>('#js-solitaire')
  const dealPileEl = root.querySelector<HTMLElement>('#js-deck-pile')
  const dealEl = root.querySelector<HTMLElement>('#js-deck-deal')
  const upperContainerEl = root.querySelector<HTMLElement>('#js-upper')
  const deskContainerEl = root.querySelector<HTMLElement>('#js-board')
  if (!gameEl || !dealPileEl || !dealEl || !upperContainerEl || !deskContainerEl) {
    throw new Error('Solitaire markup is incomplete')
  }

  const cards: CardState[] = []
  const finish: PileState[] = []
  const desk: PileState[] = []
  const deal = {
    pile: { el: dealPileEl, cards: [] as number[] },
    deal: { el: dealEl, cards: [] as number[] },
  }
  const moving = {
    element: null as HTMLDivElement | null,
    capture: false,
    index: -1,
    origin: null as Location | null,
    offset: { x: 0, y: 0 },
    destinations: [] as Destination[],
  }

  let movingTimer = 0
  let releaseTimer = 0
  let winCleanup: (() => void) | null = null
  let destroyed = false

  const getCard = (index: number) => cards[index]

  const faceUp = (card: number) => {
    cards[card].facingUp = true
    cards[card].el.classList.add('card--front')
    cards[card].el.classList.remove('card--back')
  }

  const faceDown = (card: number) => {
    cards[card].facingUp = false
    cards[card].el.classList.remove('card--front')
    cards[card].el.classList.add('card--back')
  }

  const getLastOnDesk = (index: number) => {
    const pile = desk[index].cards
    return pile.length ? pile[pile.length - 1] : null
  }

  const faceUpLastOnDesk = (index: number) => {
    const card = getLastOnDesk(index)
    if (card !== null) faceUp(card)
  }

  const getLastOnPile = (pile: 'finish' | 'deal', index: number | 'deal' | 'pile') => {
    const list = pile === 'finish' ? finish[index as number].cards : deal[index as 'deal' | 'pile'].cards
    if (!list.length) return null
    return cards[list[list.length - 1]]
  }

  const getCardLocation = (card: number): Location | null => {
    for (let i = 0; i < 7; i += 1) {
      const index = desk[i].cards.indexOf(card)
      if (index > -1) return { location: 'desk', pile: i, index }
    }
    for (let i = 0; i < 4; i += 1) {
      const index = finish[i].cards.indexOf(card)
      if (index > -1) return { location: 'finish', pile: i, index }
    }
    for (const pile of ['deal', 'pile'] as const) {
      const index = deal[pile].cards.indexOf(card)
      if (index > -1) return { location: 'deal', pile, index }
    }
    return null
  }

  const pileCards = (location: PileName, pile: number | 'deal' | 'pile') => {
    if (location === 'desk') return desk[pile as number].cards
    if (location === 'finish') return finish[pile as number].cards
    return deal[pile as 'deal' | 'pile'].cards
  }

  const setPileCards = (location: PileName, pile: number | 'deal' | 'pile', next: number[]) => {
    if (location === 'desk') desk[pile as number].cards = next
    else if (location === 'finish') finish[pile as number].cards = next
    else deal[pile as 'deal' | 'pile'].cards = next
  }

  const getSubCards = (card: number) => {
    const location = getCardLocation(card)
    if (!location) return []
    return pileCards(location.location, location.pile).filter((_, index) => index > location.index)
  }

  const moveCardTo = (dest: PileName, pile: number | 'deal' | 'pile', card: number) => {
    const location = getCardLocation(card)
    if (!location) return
    const source = pileCards(location.location, location.pile)
    const movingCards = source.filter((_, index) => index >= location.index)
    setPileCards(
      location.location,
      location.pile,
      source.filter((item) => !movingCards.includes(item)),
    )
    setPileCards(dest, pile, pileCards(dest, pile).concat(movingCards))
  }

  const canBePlacedOnCard = (child: number, parent: number) => {
    const movingCard = getCard(child)
    const parentCard = getCard(parent)
    return parentCard.number - 1 === movingCard.number && COLORS[parentCard.type] !== COLORS[movingCard.type]
  }

  const placeCardTo = (pile: number, card: number) => {
    desk[pile].cards.push(card)
    const index = deal.pile.cards.indexOf(card)
    if (index !== -1) deal.pile.cards.splice(index, 1)
  }

  const dealCards = () => {
    let card = 0
    for (let i = 0; i < 7; i += 1) {
      for (let j = i; j < 7; j += 1) {
        const last = getLastOnDesk(j)
        if (last !== null) cards[last].el.appendChild(cards[card].el)
        else desk[j].el.appendChild(cards[card].el)
        placeCardTo(j, card)
        if (j === i) faceUp(card)
        card += 1
      }
    }
  }

  const getAvailableDestinations = (index: number, first = false): Destination[] => {
    const { type, number } = getCard(index)
    const destinations: Destination[] = []
    if (number === 1) {
      for (let i = 0; i < 4; i += 1) {
        if (finish[i].cards.length === 0) {
          destinations.push({ el: finish[i].el, target: { dest: 'finish', pile: i, card: index } })
          if (first) return destinations
        }
      }
    }
    if (!getSubCards(index).length) {
      for (let i = 0; i < 4; i += 1) {
        if (finish[i].cards.length + 1 === number) {
          const last = getLastOnPile('finish', i)
          if (last?.type === type) {
            destinations.push({ el: finish[i].el, target: { dest: 'finish', pile: i, card: index } })
            if (first) return destinations
            break
          }
        }
      }
    }
    for (let i = 0; i < 7; i += 1) {
      const last = getLastOnDesk(i)
      if (last !== null) {
        if (canBePlacedOnCard(index, last)) {
          destinations.push({ el: cards[last].el, target: { dest: 'desk', pile: i, card: index } })
          if (first) return destinations
        }
      } else if (number === 13) {
        destinations.push({ el: desk[i].el, target: { dest: 'desk', pile: i, card: index } })
        if (first) return destinations
      }
    }
    return destinations
  }

  const stopWin = () => {
    winCleanup?.()
    winCleanup = null
  }

  const win = () => {
    stopWin()
    hooks.onWin?.()
    const boundingRect = gameEl.getBoundingClientRect()
    const flyers: HTMLDivElement[] = []
    const particles: { el: HTMLDivElement; x: number; y: number; sx: number; sy: number }[] = []
    let nextCard = 51
    const timers: number[] = []

    const throwCard = (x: number, y: number) => {
      if (nextCard < 0) return
      const source = cards[nextCard]
      nextCard -= 1
      const el = source.el.cloneNode(true) as HTMLDivElement
      el.classList.add('solitaire-win-card', 'card--front')
      el.classList.remove('card--back', 'card--moving')
      el.style.left = `${x}px`
      el.style.top = `${y}px`
      gameEl.appendChild(el)
      flyers.push(el)
      particles.push({
        el,
        x,
        y,
        sx: Math.floor(Math.random() * 6 - 3) * 2 || 2,
        sy: -Math.random() * 16,
      })
    }

    for (let i = 0; i < 4; i += 1) {
      const { left, top } = finish[i].el.getBoundingClientRect()
      timers.push(
        window.setInterval(() => {
          throwCard(left - boundingRect.left, top - boundingRect.top)
        }, 1000),
      )
    }

    const update = window.setInterval(() => {
      for (let i = 0; i < particles.length; ) {
        const particle = particles[i]
        particle.x += particle.sx
        particle.y += particle.sy
        if (particle.x < -71 || particle.x > gameEl.clientWidth + 71) {
          particle.el.remove()
          particles.splice(i, 1)
          continue
        }
        if (particle.y > gameEl.clientHeight - 96) {
          particle.y = gameEl.clientHeight - 96
          particle.sy = -particle.sy * 0.85
        }
        particle.sy += 0.98
        particle.el.style.left = `${Math.floor(particle.x)}px`
        particle.el.style.top = `${Math.floor(particle.y)}px`
        i += 1
      }
    }, 1000 / 60)

    const removeAnimation = () => {
      window.clearInterval(update)
      timers.forEach((timer) => window.clearInterval(timer))
      flyers.forEach((el) => el.remove())
      gameEl.removeEventListener('pointerdown', removeAnimation)
    }
    gameEl.addEventListener('pointerdown', removeAnimation)
    winCleanup = removeAnimation
  }

  const gameFinish = () => {
    if (finish.every((pile) => pile.cards.length === 13)) win()
  }

  const restartDeal = () => {
    deal.pile.cards = deal.deal.cards
    deal.deal.cards = []
    for (const card of deal.pile.cards) {
      faceDown(card)
      dealPileEl.appendChild(cards[card].el)
    }
  }

  const handleClick = (index: number) => (event: MouseEvent) => {
    event.stopPropagation()
    const { el, facingUp } = getCard(index)
    if (moving.capture) return
    if (facingUp) {
      const location = getCardLocation(index)
      if (!location) return
      if (location.location === 'deal' && location.pile === 'deal') {
        const last = getLastOnPile('deal', 'deal')
        if (last?.el !== el) return
      }
      const destinations = getAvailableDestinations(index, true)
      if (!destinations.length) return
      const destination = destinations[0]
      moveCardTo(destination.target.dest, destination.target.pile, destination.target.card)
      if (location.location === 'desk') faceUpLastOnDesk(location.pile as number)
      destination.el.appendChild(el)
      hooks.onMove?.()
      gameFinish()
      return
    }
    const location = getCardLocation(index)
    if (location?.location === 'deal' && location.pile === 'pile') {
      const max = deal.pile.cards.length - 1
      const min = Math.max(-1, max - 3)
      for (let i = max; i > min; i -= 1) {
        const card = deal.pile.cards[i]
        faceUp(card)
        moveCardTo('deal', 'deal', card)
        dealEl.appendChild(cards[card].el)
      }
      hooks.onDeal?.()
    }
  }

  const startMovingPosition = (event: PointerEvent) => {
    const el = moving.element
    if (!el) return
    const { top, left } = el.getBoundingClientRect()
    el.classList.add('card--moving')
    moving.offset = { x: event.clientX - left, y: event.clientY - top }
    el.style.left = `${event.clientX - moving.offset.x}px`
    el.style.top = `${event.clientY - moving.offset.y - 5}px`
  }

  const captureMove = (index: number) => (event: PointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const { el, facingUp } = getCard(index)
    if (!facingUp) return
    const location = getCardLocation(index)
    if (location?.location === 'deal' && location.pile === 'deal') {
      const last = getLastOnPile('deal', 'deal')
      if (last?.el !== el) return
    }
    movingTimer = window.setTimeout(() => {
      moving.element = cards[index].el
      moving.capture = true
      moving.index = index
      moving.origin = getCardLocation(index)
      startMovingPosition(event)
      const destinations = getAvailableDestinations(index)
      moving.destinations = destinations
      for (const dest of destinations) {
        dest.el.classList.add('finish-dest')
        const box = dest.el.getBoundingClientRect()
        dest.offset = { top: box.top, left: box.left, width: box.width, height: box.height }
      }
    }, 200)
  }

  const dropCard = (x: number, y: number) => {
    for (const destination of moving.destinations) {
      destination.el.classList.remove('finish-dest')
      const box = destination.offset
      if (!box) continue
      if (x > box.left && x < box.left + box.width && y > box.top && y < box.top + box.height) {
        moveCardTo(destination.target.dest, destination.target.pile, destination.target.card)
        destination.el.appendChild(moving.element!)
        if (moving.origin?.location === 'desk') faceUpLastOnDesk(moving.origin.pile as number)
        hooks.onMove?.()
        gameFinish()
      }
    }
  }

  const releaseMove = (event: PointerEvent) => {
    window.clearTimeout(movingTimer)
    window.clearTimeout(releaseTimer)
    if (!moving.capture || !moving.element) return
    releaseTimer = window.setTimeout(() => {
      dropCard(event.clientX, event.clientY)
      if (moving.element) {
        moving.element.classList.remove('card--moving')
        moving.element.style.left = ''
        moving.element.style.top = ''
      }
      moving.element = null
      moving.capture = false
    }, 100)
  }

  const handleMove = (event: PointerEvent) => {
    if (!moving.capture || !moving.element) return
    moving.element.style.left = `${event.clientX - moving.offset.x}px`
    moving.element.style.top = `${event.clientY - moving.offset.y}px`
  }

  const resetGame = () => {
    if (destroyed) return
    stopWin()
    for (let i = 0; i < 7; i += 1) desk[i].cards = []
    for (let i = 0; i < 4; i += 1) finish[i].cards = []
    deal.pile.cards = []
    deal.deal.cards = []
    shuffleInPlace(cards)
    for (let i = 0; i < cards.length; i += 1) {
      const { facingUp, el } = cards[i]
      deal.pile.cards.push(i)
      el.onpointerdown = captureMove(i)
      el.onpointerup = releaseMove
      el.onclick = handleClick(i)
      if (facingUp) faceDown(i)
      dealPileEl.appendChild(el)
    }
    dealCards()
    hooks.onDeal?.()
  }

  for (let i = 0; i < 4; i += 1) {
    for (let j = 1; j <= 13; j += 1) {
      const el = document.createElement('div')
      el.classList.add('card', `card--${SUITS[i]}-${j}`, 'card--back')
      paintCard(el, SUITS[i], j)
      cards.push({ el, type: SUITS[i], number: j, facingUp: false })
    }
  }

  for (let i = 0; i < 4; i += 1) {
    const el = document.createElement('div')
    el.classList.add('aces', `aces--${i}`)
    finish.push({ el, cards: [] })
    upperContainerEl.appendChild(el)
  }

  for (let i = 0; i < 7; i += 1) {
    const el = document.createElement('div')
    el.classList.add('seven', `seven--${i}`)
    desk.push({ el, cards: [] })
    deskContainerEl.appendChild(el)
  }

  dealPileEl.onclick = () => restartDeal()
  window.addEventListener('pointermove', handleMove)
  window.addEventListener('pointerup', releaseMove)
  resetGame()

  return {
    reset: resetGame,
    destroy: () => {
      destroyed = true
      stopWin()
      window.clearTimeout(movingTimer)
      window.clearTimeout(releaseTimer)
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', releaseMove)
      dealPileEl.onclick = null
      cards.forEach((card) => {
        card.el.onpointerdown = null
        card.el.onpointerup = null
        card.el.onclick = null
        card.el.remove()
      })
      finish.forEach((pile) => pile.el.remove())
      desk.forEach((pile) => pile.el.remove())
    },
  }
}
