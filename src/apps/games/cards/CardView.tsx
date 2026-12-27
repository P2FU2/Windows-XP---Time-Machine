import type { CSSProperties, MouseEvent } from 'react'
import { isRed, RANKS, SUIT_MARK, type Card } from './model'

export function CardView({
  card,
  selected,
  style,
  onClick,
  onDoubleClick,
}: {
  card: Card
  selected?: boolean
  style?: CSSProperties
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  onDoubleClick?: (event: MouseEvent<HTMLButtonElement>) => void
}) {
  const red = isRed(card.suit)
  return (
    <button
      type="button"
      className={`xp-card ${card.faceUp ? 'is-front' : 'is-back'} ${red ? 'is-red' : ''} ${selected ? 'is-selected' : ''}`}
      style={style}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      aria-label={card.faceUp ? `${RANKS[card.rank]}${SUIT_MARK[card.suit]}` : 'Carta virada'}
    >
      {card.faceUp && (
        <>
          <span className="xp-card-corner">
            {RANKS[card.rank]}
            {SUIT_MARK[card.suit]}
          </span>
          <span className="xp-card-pip">{SUIT_MARK[card.suit]}</span>
          <span className="xp-card-corner is-bottom">
            {RANKS[card.rank]}
            {SUIT_MARK[card.suit]}
          </span>
        </>
      )}
    </button>
  )
}
