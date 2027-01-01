import { type Codec, eventsOf, fieldsOf, integer, listOf, oneOf } from '../bits'
import {
  CARD_BITS,
  cardNumbered,
  numberOf,
  SUITED_CARDS,
  shortJournal,
  suitedCard,
} from '../short-journal'
import {
  evolve,
  type GameEvent,
  type GameState,
  jester,
  type PlayingCard,
} from './engine'

const JESTERS = [jester(1), jester(2)]

const playingCard: Codec<PlayingCard> = {
  write: (out, value) =>
    out.put(
      value.suit === null
        ? SUITED_CARDS + JESTERS.findIndex(({ id }) => id === value.id)
        : numberOf(value),
      CARD_BITS,
    ),
  read: (input) => {
    const number = input.take(CARD_BITS)
    return JESTERS[number - SUITED_CARDS] ?? cardNumbered(number)
  },
}

const handOf = (state: GameState | null): readonly PlayingCard[] =>
  state?.players[state.current]?.hand ?? []

/** Cartas que saem da mão de quem está na vez: um bit para cada carta dela. */
const fromHand: Codec<readonly PlayingCard[], GameState | null> = {
  write: (out, cards, state) => {
    const ids = cards.map(({ id }) => id)
    const leaving = handOf(state).filter(({ id }) => ids.includes(id))
    if (leaving.map(({ id }) => id).join() !== ids.join())
      throw new RangeError('As cartas não saíram da mão na ordem dela')
    for (const { id } of handOf(state)) out.put(ids.includes(id) ? 1 : 0, 1)
  },
  read: (input, state) => handOf(state).filter(() => input.take(1) === 1),
}

const player = integer(2)
const attack = integer(5)
/** Cabe na mão de qualquer número de jogadores. */
const hand = listOf(playingCard, 4)
const pile = listOf(playingCard, CARD_BITS)

const event = eventsOf<GameEvent, GameState | null>(5, {
  'game-started': {
    hands: listOf(hand, 3),
    castle: listOf(suitedCard, 4),
    tavern: pile,
    soloJesters: integer(2),
  },
  'turn-started': { player },
  'cards-played': { player, cards: fromHand },
  yielded: { player },
  'immunity-cancelled': {},
  'shield-raised': { amount: integer(6) },
  'tavern-healed': { cards: pile },
  'cards-drawn': { draws: listOf(fieldsOf({ player, cards: hand }), 3) },
  'enemy-damaged': { damage: integer(6) },
  'enemy-defeated': { card: suitedCard, exact: oneOf([false, true]) },
  'enemy-revealed': { card: suitedCard },
  'enemy-attacked': { player, attack },
  'damage-suffered': { player, attack, cards: fromHand },
  'jester-flipped': { player, discarded: fromHand, remaining: integer(2) },
  'game-won': { medal: oneOf([null, 'gold', 'silver', 'bronze']) },
  'game-lost': { player, reason: oneOf(['cannot-cover-damage', 'cannot-act']) },
  'game-abandoned': { player },
})

export const shortRegicide = shortJournal<GameState, GameEvent>(2, event, { evolve })
