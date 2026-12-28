import { type Card, rankOf, type Suit } from '../cards'
import { type HistoryLine, historyOf } from '../history'
import type { Journal, Moment } from '../journal'
import {
  CARDS_PER_TURN,
  canAvoid,
  canUseWeapon,
  cardsInRoom,
  damageFrom,
  type FightMode,
  type GameEvent,
  type GameState,
  kindOf,
  MAX_HEALTH,
  scoreOf,
} from './engine'

export interface CardView {
  readonly id: string
  readonly suit: Suit
  readonly rank: string
  readonly value: number
}

export interface Choice {
  readonly fight: FightMode
  readonly label: string
  readonly effect: string
}

export interface SlotView {
  readonly filled: boolean
  readonly card: CardView
  readonly choices: readonly Choice[]
}

/**
 * Tudo o que a tela mostra, em JSON simples. Não contém a ordem do baralho, então
 * pode ser enviado a um espectador. Também não usa `null`: nos signals do Datastar,
 * `null` significa "remover a chave".
 */
export interface GameView {
  readonly status: GameState['status']
  readonly health: number
  readonly dungeonCount: number
  readonly discardCount: number
  readonly room: readonly SlotView[]
  readonly armed: boolean
  readonly weapon: CardView
  readonly slain: readonly CardView[]
  readonly weaponReach: string
  readonly canAvoid: boolean
  readonly turnHint: string
  readonly message: string
  readonly history: readonly HistoryLine[]
  readonly score: number
}

/** A foto enviada aos espectadores, com a jogada do diário a que ela corresponde. */
export interface BroadcastView extends GameView {
  readonly match: string
  readonly step: number
}

const WELCOME = 'Atravesse a masmorra inteira sem perder toda a vida.'

const NO_CARD: CardView = { id: '', suit: 'spades', rank: '', value: 0 }

const cardView = (c: Card): CardView => ({
  id: c.id,
  suit: c.suit,
  rank: rankOf(c),
  value: c.value,
})

const damageText = (damage: number): string =>
  damage === 0 ? 'sem dano' : `−${damage} de vida`

const monsterChoices = (state: GameState, monster: Card): Choice[] => {
  const option = (fight: FightMode, label: string): Choice => ({
    fight,
    label,
    effect: damageText(damageFrom(state, monster, fight)),
  })
  const barehanded = option('barehanded', 'Mãos nuas')
  return canUseWeapon(state, monster)
    ? [option('weapon', 'Com a arma'), barehanded]
    : [barehanded]
}

const potionChoice = (state: GameState, potion: Card): Choice => {
  if (state.potionUsedThisTurn) {
    return { fight: 'barehanded', label: 'Descartar', effect: 'já bebeu neste turno' }
  }
  const healed = Math.min(potion.value, MAX_HEALTH - state.health)
  return { fight: 'barehanded', label: 'Beber', effect: `+${healed} de vida` }
}

const weaponChoice = ({ weapon }: GameState, found: Card): Choice => ({
  fight: 'barehanded',
  label: 'Equipar',
  effect: weapon ? `troca a arma ${weapon.card.value}` : `força ${found.value}`,
})

const choicesFor = (state: GameState, c: Card): Choice[] => {
  if (state.status !== 'playing') return []
  switch (kindOf(c)) {
    case 'weapon':
      return [weaponChoice(state, c)]
    case 'potion':
      return [potionChoice(state, c)]
    case 'monster':
      return monsterChoices(state, c)
  }
}

const weaponReach = ({ weapon }: GameState): string => {
  if (!weapon) return ''
  const last = weapon.slain.at(-1)
  if (!last) return 'Alcança qualquer monstro'
  return last.value > 2
    ? `Alcança monstros até ${last.value - 1}`
    : 'Não alcança mais nenhum monstro'
}

const turnHint = (state: GameState): string => {
  if (state.status !== 'playing') return ''
  const left = Math.min(cardsInRoom(state).length, CARDS_PER_TURN - state.facedThisTurn)
  return left === 1 ? 'Enfrente mais 1 carta' : `Enfrente ${left} cartas`
}

const describeEvent = (event: GameEvent): string => {
  switch (event.type) {
    case 'room-avoided':
      return 'Você evitou a sala. A próxima é obrigatória.'
    case 'weapon-equipped':
      return `Você equipou a arma ${event.card.value}.`
    case 'potion-drunk':
      return event.healed === 0
        ? 'Você bebeu a poção com a vida cheia.'
        : `A poção recuperou ${event.healed} de vida.`
    case 'potion-wasted':
      return 'Segunda poção do turno: descartada sem efeito.'
    case 'monster-slain':
      return event.damage === 0
        ? `Você matou o monstro ${event.card.value} sem se ferir.`
        : `Você enfrentou o monstro ${event.card.value}: −${event.damage} de vida.`
    case 'game-won':
      return 'Você atravessou a masmorra.'
    case 'game-lost':
      return 'Você morreu na masmorra.'
    case 'game-started':
      return WELCOME
    case 'room-dealt':
      return ''
  }
}

const describeEvents = (events: readonly GameEvent[]): string =>
  events.map(describeEvent).filter(Boolean).join(' ')

export const toView = (
  { state, events }: Moment<GameState, GameEvent>,
  { entries }: Journal<GameEvent>,
): GameView => ({
  status: state.status,
  health: state.health,
  dungeonCount: state.dungeon.length,
  discardCount: state.discard.length,
  room: state.room.map((c) => ({
    filled: c !== null,
    card: c ? cardView(c) : NO_CARD,
    choices: c ? choicesFor(state, c) : [],
  })),
  armed: state.weapon !== null,
  weapon: state.weapon ? cardView(state.weapon.card) : NO_CARD,
  slain: state.weapon?.slain.map(cardView) ?? [],
  weaponReach: weaponReach(state),
  canAvoid: canAvoid(state),
  turnHint: turnHint(state),
  message: describeEvents(events),
  history: historyOf(entries, describeEvents),
  score: scoreOf(state),
})

export const toBroadcast = (
  view: GameView,
  { id, entries }: Journal<GameEvent>,
): BroadcastView => ({ ...view, match: id, step: entries.length - 1 })
