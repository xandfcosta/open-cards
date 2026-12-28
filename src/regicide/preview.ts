import { applyCommand, attackOf, type GameEvent, type GameState } from './engine'
import { commandFor } from './selection'
import { capitalize, countCards, immuneSuit, SUIT_NAMES } from './view'

const previewEvent = (event: GameEvent): string => {
  switch (event.type) {
    case 'enemy-damaged':
      return `${event.damage} de dano`
    case 'tavern-healed':
      return `${countCards(event.cards.length)} do descarte para a taverna`
    case 'cards-drawn':
      return `compra ${countCards(event.draws.reduce((sum, { cards }) => sum + cards.length, 0))}`
    case 'enemy-defeated':
      return event.exact
        ? 'derrota exata, e o inimigo vai para o topo da taverna'
        : 'derrota o inimigo'
    default:
      return ''
  }
}

/**
 * O que o ataque escolhido faria, sem nunca mencionar o próximo inimigo. Precisa da partida
 * completa, então só serve ao jogo solo.
 */
export const previewAttack = (state: GameState, selected: readonly string[]): string => {
  if (state.phase !== 'play' || selected.length === 0) return ''
  // O sorteio fixo não muda nada do que a prévia mostra.
  const command = commandFor(state, selected)
  const result = applyCommand(state, state.current, command, () => 0)
  if (!result.ok) return ''
  const effects = result.events.map(previewEvent).filter(Boolean)
  const defeated = result.events.some((e) => e.type === 'enemy-defeated')
  const attack = attackOf(result.state.enemy)
  if (!defeated && attack < attackOf(state.enemy)) {
    effects.push(`o ataque do inimigo cai para ${attack}`)
  }
  const suit = immuneSuit(state.enemy)
  const wasted = (state.players[state.current]?.hand ?? []).some(
    (c) => selected.includes(c.id) && c.suit === suit,
  )
  if (suit && wasted) effects.push(`sem o poder de ${SUIT_NAMES[suit]}`)
  return `${capitalize(effects.join(', '))}.`
}
