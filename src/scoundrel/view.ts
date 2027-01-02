import { type Card, rankOf, type Suit } from '../cards'
import { type HistoryLine, historyOf } from '../history'
import type { Journal, Moment } from '../journal'
import { type MatchSummary, NO_SUMMARY } from '../match-summary'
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
} from './engine'
import { scoundrelSummary } from './summary'

export interface CardView {
  readonly id: string
  readonly suit: Suit
  readonly rank: string
  readonly value: number
}

/** Para onde se arrasta a carta para fazer a escolha. */
export type DropArea = 'weapon' | 'health' | 'discard'

export interface Choice {
  readonly fight: FightMode
  readonly label: string
  readonly effect: string
  /** O que cabe na própria carta. O número fica vazio quando a vida não está em jogo. */
  readonly shortLabel: string
  readonly shortEffect: string
  /** Quanto a vida vai andar se esta for a escolha. */
  readonly change: number
  readonly drop: DropArea
}

/**
 * O que se vê acontecer na mesa, para a tela animar. Só `game-started` fica de fora: ele revela a
 * ordem do baralho, e a view vai também para quem assiste.
 */
export type Move = Exclude<GameEvent, { readonly type: 'game-started' }>

export interface EndingView {
  readonly title: string
  readonly text: string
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
  readonly match: string
  /** A jogada do diário que esta view mostra. Só a seguinte à última vista pode ser animada. */
  readonly step: number
  readonly moves: readonly Move[]
  readonly status: GameState['status']
  readonly health: number
  readonly dungeonCount: number
  readonly discardCount: number
  /** As cartas de cima do descarte, da mais antiga à mais recente. */
  readonly discardTop: readonly CardView[]
  readonly room: readonly SlotView[]
  readonly armed: boolean
  readonly weapon: CardView
  readonly slain: readonly CardView[]
  readonly weaponReach: string
  readonly canAvoid: boolean
  readonly turnHint: string
  readonly facedThisTurn: number
  readonly message: string
  readonly history: readonly HistoryLine[]
  readonly ending: EndingView
  /** Vazio até o fim. Quem assiste não tem o diário, então recebe a conta pronta. */
  readonly summary: MatchSummary
}

/** Quantas cartas do descarte ficam à vista. */
export const DISCARD_TOP = 4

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
  const option = (
    fight: FightMode,
    label: string,
    shortLabel: string,
    drop: DropArea,
  ): Choice => {
    const damage = damageFrom(state, monster, fight)
    return {
      fight,
      label,
      effect: damageText(damage),
      shortLabel,
      shortEffect: damage === 0 ? '0' : `−${damage}`,
      change: 0 - Math.min(damage, state.health),
      drop,
    }
  }
  const barehanded = option('barehanded', 'Mãos nuas', 'Mãos', 'health')
  return canUseWeapon(state, monster)
    ? [option('weapon', 'Com a arma', 'Arma', 'weapon'), barehanded]
    : [barehanded]
}

const potionChoice = (state: GameState, potion: Card): Choice => {
  if (state.potionUsedThisTurn) {
    return {
      fight: 'barehanded',
      label: 'Descartar',
      effect: 'já bebeu neste turno',
      shortLabel: 'Sem efeito',
      shortEffect: '',
      change: 0,
      drop: 'discard',
    }
  }
  const healed = Math.min(potion.value, MAX_HEALTH - state.health)
  return {
    fight: 'barehanded',
    label: 'Beber',
    effect: `+${healed} de vida`,
    shortLabel: 'Beber',
    shortEffect: `+${healed}`,
    change: healed,
    drop: 'health',
  }
}

const weaponChoice = ({ weapon }: GameState, found: Card): Choice => ({
  fight: 'barehanded',
  label: 'Equipar',
  effect: weapon ? `troca a arma ${weapon.card.value}` : `força ${found.value}`,
  shortLabel: 'Equipar',
  shortEffect: '',
  change: 0,
  drop: 'weapon',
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
  if (!weapon) return 'Sem arma'
  const last = weapon.slain.at(-1)
  if (!last) return 'Alcança qualquer monstro'
  return last.value > 2
    ? `Alcança até ${last.value - 1}`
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
    case 'game-abandoned':
      return 'Você desistiu da partida.'
    case 'game-started':
      return WELCOME
    case 'room-dealt':
      return ''
  }
}

const describeEvents = (events: readonly GameEvent[]): string =>
  events.map(describeEvent).filter(Boolean).join(' ')

const endingOf = (state: GameState): EndingView => {
  switch (state.status) {
    case 'playing':
      return { title: '', text: '' }
    case 'won':
      return {
        title: 'Você saiu vivo',
        text: 'A masmorra ficou para trás.',
      }
    case 'lost':
      return {
        title: 'Você morreu',
        text: 'Os monstros que restaram contam contra você.',
      }
  }
}

const isVisible = (event: GameEvent): event is Move => event.type !== 'game-started'

export const toView = (
  { state, events }: Moment<GameState, GameEvent>,
  journal: Journal<GameEvent>,
): GameView => ({
  match: journal.id,
  step: journal.entries.length - 1,
  moves: events.filter(isVisible),
  status: state.status,
  health: state.health,
  dungeonCount: state.dungeon.length,
  discardCount: state.discard.length,
  discardTop: state.discard.slice(-DISCARD_TOP).map(cardView),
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
  facedThisTurn: state.facedThisTurn,
  message: describeEvents(events),
  history: historyOf(journal.entries, describeEvents),
  ending: endingOf(state),
  summary: state.status === 'playing' ? NO_SUMMARY : scoundrelSummary(journal),
})
