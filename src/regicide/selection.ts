import { type Command, type GameState, isValidPlay } from './engine'

/** O comando que as cartas escolhidas representam na fase atual. */
export const commandFor = (state: GameState, cardIds: readonly string[]): Command => ({
  type: state.phase === 'suffer' ? 'discard' : 'play',
  cardIds,
})

/**
 * Marca ou desmarca uma carta. Ao atacar, uma carta que não combina com as já marcadas
 * começa uma nova escolha, para que trocar de ideia custe um toque só.
 */
export const toggleCard = (
  state: GameState,
  selected: readonly string[],
  cardId: string,
): readonly string[] => {
  if (selected.includes(cardId)) return selected.filter((id) => id !== cardId)
  const extended = [...selected, cardId]
  if (state.phase === 'suffer') return extended
  const hand = state.players[state.current]?.hand ?? []
  return isValidPlay(hand.filter((c) => extended.includes(c.id))) ? extended : [cardId]
}
