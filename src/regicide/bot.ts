import {
  attackOf,
  type Command,
  canYield,
  healthOf,
  isValidPlay,
  MAX_COMBO_CARDS,
  type PlayingCard,
  SETUP,
  strengthOf,
  totalStrength,
} from './engine'
import type { SeatState } from './seat'

/** O que uma jogada vale, comparada às outras. */
interface Option {
  readonly command: Command
  readonly worth: number
}

/** Quem não cobre o ataque perde a partida de todos: só se escolhe isso sem outra saída. */
const DOOM = -1000
const KILL = 100
const EXACT_KILL = 15
const JESTER = 4

/** Todos os conjuntos de até `size` cartas, e o vazio. A mão tem no máximo oito. */
const combosOf = (hand: readonly PlayingCard[], size: number): PlayingCard[][] => {
  const combos: PlayingCard[][] = [[]]
  for (const card of hand) {
    const smaller = combos.filter(({ length }) => length < size)
    combos.push(...smaller.map((combo) => [...combo, card]))
  }
  return combos
}

const idsOf = (cards: readonly PlayingCard[]) => cards.map(({ id }) => id)

const worthOfPlay = (state: SeatState, cards: readonly PlayingCard[]): number => {
  const { enemy, hand, players, tavernCount, discardCount } = state
  const strength = totalStrength(cards)
  const works = (suit: PlayingCard['suit']) =>
    cards.some((card) => card.suit === suit) &&
    (enemy.immunityCancelled || enemy.card.suit !== suit)
  const damage = works('clubs') ? strength * 2 : strength
  const health = healthOf(enemy) - enemy.damage

  const healed = works('hearts') ? Math.min(strength, discardCount) : 0
  const limit = SETUP[players.length]?.handSize ?? 0
  const room = players.reduce((sum, { cardCount }) => sum + limit - cardCount, 0)
  const drawn = works('diamonds')
    ? Math.min(strength, tavernCount + healed, room + cards.length)
    : 0
  const help = drawn * 1.5 + healed * (tavernCount < 10 ? 1 : 0.5)

  // Gastar carta alta à toa faz falta na defesa.
  if (damage >= health) {
    return KILL + (damage === health ? EXACT_KILL : 0) + help - strength * 0.5
  }
  const shield = works('spades') ? strength : 0
  const attack = Math.max(0, attackOf(enemy) - shield)
  const left = totalStrength(hand) - strength
  // As cartas compradas também defendem, mas não se sabe quais serão.
  if (left < attack) return DOOM + left - attack + drawn
  return damage + help + (attackOf(enemy) - attack) * 1.5
}

const optionsToPlay = (state: SeatState): Option[] => {
  const plays = combosOf(state.hand, MAX_COMBO_CARDS)
    .filter(isValidPlay)
    .map((cards): Option => {
      const isJester = cards[0]?.suit === null
      return {
        command: { type: 'play', cardIds: idsOf(cards) },
        worth: isJester ? JESTER : worthOfPlay(state, cards),
      }
    })
  if (!canYield(state)) return plays
  const covered = totalStrength(state.hand) >= attackOf(state.enemy)
  return [...plays, { command: { type: 'yield' }, worth: covered ? 0 : DOOM - 100 }]
}

/** As cartas que cobrem o ataque com a menor sobra e, no empate, em menor número. */
const cheapestCover = ({ hand, enemy }: SeatState): readonly PlayingCard[] => {
  const attack = attackOf(enemy)
  const useful = hand.filter((card) => strengthOf(card) > 0)
  const covers = combosOf(useful, useful.length).filter(
    (cards) => totalStrength(cards) >= attack,
  )
  return covers.reduce(
    (best, cards) =>
      totalStrength(cards) < totalStrength(best) ||
      (totalStrength(cards) === totalStrength(best) && cards.length < best.length)
        ? cards
        : best,
    useful,
  )
}

/** Quem tem mais cartas aguenta melhor o próximo ataque. */
const strongest = ({ players }: SeatState): number =>
  players.reduce(
    (best, { cardCount }, player) =>
      cardCount > (players[best]?.cardCount ?? 0) ? player : best,
    0,
  )

/**
 * O que o bot joga no lugar de quem saiu, que precisa ser o da vez. Ele recebe só o que essa pessoa
 * veria: um bot que conhecesse o baralho seria trapaça.
 */
export const botCommand = (state: SeatState): Command => {
  if (state.phase === 'choose-next')
    return { type: 'choose-next', player: strongest(state) }
  if (state.phase === 'suffer')
    return { type: 'discard', cardIds: idsOf(cheapestCover(state)) }
  const options = optionsToPlay(state)
  return options.reduce((best, option) => (option.worth > best.worth ? option : best))
    .command
}
