import { type Command, isValidPlay } from './engine'
import type { SeatState } from './seat'

type Choice = Pick<SeatState, 'phase' | 'hand'>

/** O comando que as cartas escolhidas representam na fase atual. */
export const commandFor = (
  { phase }: Pick<SeatState, 'phase'>,
  cardIds: readonly string[],
): Command => ({ type: phase === 'suffer' ? 'discard' : 'play', cardIds })

/**
 * Marca ou desmarca uma carta. Ao atacar, uma carta que não combina com as já marcadas
 * começa uma nova escolha, para que trocar de ideia custe um toque só.
 */
export const toggleCard = (
  { phase, hand }: Choice,
  selected: readonly string[],
  cardId: string,
): readonly string[] => {
  if (selected.includes(cardId)) return selected.filter((id) => id !== cardId)
  const extended = [...selected, cardId]
  if (phase === 'suffer') return extended
  return isValidPlay(hand.filter((c) => extended.includes(c.id))) ? extended : [cardId]
}
