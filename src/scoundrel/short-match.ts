import { eventsOf, integer, listOf, oneOf } from '../bits'
import { CARD_BITS, shortJournal, suitedCard } from '../short-journal'
import { evolve, type GameEvent, type GameState } from './engine'

/** Perder desconta os monstros que restam, então os pontos podem ser negativos. */
const score = integer(9, -256)
const roomCards = listOf(suitedCard, 3)

const event = eventsOf<GameEvent, GameState | null>(4, {
  'game-started': { dungeon: listOf(suitedCard, CARD_BITS) },
  'room-dealt': { cards: roomCards },
  'room-avoided': { cards: roomCards },
  'weapon-equipped': { card: suitedCard },
  'potion-drunk': { card: suitedCard, healed: integer(5) },
  'potion-wasted': { card: suitedCard },
  'monster-slain': {
    card: suitedCard,
    fight: oneOf(['weapon', 'barehanded']),
    damage: integer(4),
  },
  'game-won': { score },
  'game-lost': { score },
  'game-abandoned': { score },
})

export const shortScoundrel = shortJournal<GameState, GameEvent>(1, event, { evolve })
