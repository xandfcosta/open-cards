import { rankOf, type Suit } from '../cards'
import { type HistoryLine, historyOf } from '../history'
import {
  attackOf,
  canYield,
  type Enemy,
  type GameState,
  healthOf,
  isValidPlay,
  type Medal,
  medalOf,
  type PlayingCard,
  strengthOf,
  totalStrength,
} from './engine'
import type { SeatEvent, SeatMatch, SeatState } from './seat'

export interface CardView {
  readonly id: string
  readonly suit: Suit | 'jester'
  readonly rank: string
  readonly value: number
  readonly name: string
}

export interface HandCardView extends CardView {
  readonly selected: boolean
}

export interface EnemyView {
  readonly card: CardView
  readonly health: number
  readonly healthLeft: number
  readonly attack: number
  readonly immunity: string
}

export interface CastleMark {
  readonly rank: string
  readonly progress: 'defeated' | 'current' | 'waiting'
}

/**
 * Tudo o que a tela mostra a um jogador. Sem `null`: nos signals do Datastar, `null`
 * significa "remover a chave".
 */
export interface GameView {
  readonly status: GameState['status']
  readonly enemy: EnemyView
  readonly castle: readonly CastleMark[]
  readonly table: readonly CardView[]
  readonly hand: readonly HandCardView[]
  readonly tavernCount: number
  readonly discardCount: number
  readonly jesters: number
  readonly canFlipJester: boolean
  readonly canSelect: boolean
  readonly canYield: boolean
  readonly choosingNext: boolean
  readonly hint: string
  readonly confirmLabel: string
  readonly canConfirm: boolean
  readonly preview: string
  readonly message: string
  readonly history: readonly HistoryLine[]
  readonly ending: string
}

const WELCOME = 'Derrote os doze nobres do castelo antes que sua mão acabe.'

const CASTLE_RANKS = [...'JJJJQQQQKKKK']

export const SUIT_NAMES: Record<Suit, string> = {
  clubs: 'paus',
  spades: 'espadas',
  diamonds: 'ouros',
  hearts: 'copas',
}

const FACE_NAMES: Record<string, string> = {
  J: 'valete',
  Q: 'dama',
  K: 'rei',
  A: 'ás',
}

const MEDAL_TEXT: Record<Medal, string> = {
  gold: 'Vitória de ouro: nenhum Coringa usado.',
  silver: 'Vitória de prata: um Coringa usado.',
  bronze: 'Vitória de bronze: os dois Coringas usados.',
}

const nameOf = (c: PlayingCard): string => {
  if (c.suit === null) return 'Coringa'
  const rank = rankOf(c)
  return `${FACE_NAMES[rank] ?? rank} de ${SUIT_NAMES[c.suit]}`
}

const withArticle = (c: PlayingCard): string =>
  `${c.value === 12 ? 'a' : 'o'} ${nameOf(c)}`

export const capitalize = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1)

export const countCards = (count: number): string =>
  count === 1 ? '1 carta' : `${count} cartas`

const listCards = (cards: readonly PlayingCard[]): string =>
  new Intl.ListFormat('pt-BR').format(cards.map(nameOf))

type Names = readonly string[]

const nameAt = (names: Names, player: number): string =>
  names[player] ?? `Jogador ${player + 1}`

const cardView = (c: PlayingCard): CardView => ({
  id: c.id,
  suit: c.suit ?? 'jester',
  rank: c.suit === null ? '' : rankOf(c),
  value: strengthOf(c),
  name: nameOf(c),
})

/** O naipe cujo poder o inimigo anula, se ainda houver. */
export const immuneSuit = (enemy: Enemy): Suit | null =>
  enemy.immunityCancelled ? null : enemy.card.suit

const enemyView = (enemy: Enemy): EnemyView => {
  const suit = immuneSuit(enemy)
  const health = healthOf(enemy)
  return {
    card: cardView(enemy.card),
    health,
    healthLeft: Math.max(0, health - enemy.damage),
    attack: attackOf(enemy),
    immunity: suit ? `Imune ao poder de ${SUIT_NAMES[suit]}` : 'Sem imunidade',
  }
}

const defeatedCount = ({ castleCount, status }: SeatState): number => {
  const standing = status === 'won' ? 0 : castleCount + 1
  return CASTLE_RANKS.length - standing
}

const castleView = (state: SeatState): CastleMark[] => {
  const defeated = defeatedCount(state)
  return CASTLE_RANKS.map((rank, index) => {
    if (index < defeated) return { rank, progress: 'defeated' }
    return { rank, progress: index === defeated ? 'current' : 'waiting' }
  })
}

const canConfirm = (state: SeatState, chosen: readonly PlayingCard[]): boolean => {
  if (state.status !== 'playing' || state.current !== state.seat) return false
  if (state.phase === 'play') return isValidPlay(chosen)
  return state.phase === 'suffer' && totalStrength(chosen) >= attackOf(state.enemy)
}

const hintOf = (state: SeatState, names: Names): string => {
  const { hand, seat, current, phase } = state
  if (state.status !== 'playing') return ''
  if (current !== seat) return `Vez de ${nameAt(names, current)}.`
  if (phase === 'choose-next') return 'Escolha quem joga em seguida.'
  if (phase === 'play') {
    if (hand.length > 0) return 'Escolha uma carta ou um combo para atacar.'
    return canYield(state)
      ? 'Sua mão acabou. Passe a vez.'
      : 'Sua mão acabou. Vire um Coringa para continuar.'
  }
  const attack = attackOf(state.enemy)
  return totalStrength(hand) < attack
    ? `O inimigo ataca com ${attack} e sua mão não cobre. Vire um Coringa.`
    : `O inimigo ataca com ${attack}. Descarte cartas que somem pelo menos ${attack}.`
}

const endingOf = (state: SeatState): string => {
  const medal = medalOf(state)
  if (medal) return MEDAL_TEXT[medal]
  if (state.status === 'won') return 'Vitória! Os doze nobres caíram.'
  if (state.status !== 'lost') return ''
  return `Inimigos derrotados: ${defeatedCount(state)} de ${CASTLE_RANKS.length}.`
}

const describeLoss = (
  { player, reason }: Extract<SeatEvent, { type: 'game-lost' }>,
  seat: number,
  names: Names,
): string => {
  if (player === seat) {
    return reason === 'cannot-act'
      ? 'Você ficou sem cartas para jogar.'
      : 'Sua mão não cobre o ataque. Você morreu.'
  }
  return reason === 'cannot-act'
    ? `${nameAt(names, player)} ficou sem cartas para jogar. Todos perdem.`
    : `A mão de ${nameAt(names, player)} não cobre o ataque. Todos perdem.`
}

const describeEvent = (event: SeatEvent, seat: number, names: Names): string => {
  const who = (player: number) => (player === seat ? 'Você' : nameAt(names, player))
  switch (event.type) {
    case 'game-started':
      return WELCOME
    case 'cards-played':
      return `${who(event.player)} jogou ${listCards(event.cards)}.`
    case 'yielded':
      return `${who(event.player)} passou a vez.`
    case 'immunity-cancelled':
      return 'O inimigo perdeu a imunidade.'
    case 'tavern-healed':
      return event.count === 0
        ? 'Não havia descarte para devolver à taverna.'
        : `Do descarte para a taverna: ${countCards(event.count)}.`
    case 'cards-drawn':
      return event.draws.length === 0
        ? 'Nenhuma carta comprada.'
        : event.draws
            .map((draw) => `${who(draw.player)} comprou ${countCards(draw.count)}.`)
            .join(' ')
    case 'enemy-damaged':
      return `O inimigo sofreu ${event.damage} de dano.`
    case 'enemy-defeated':
      return event.exact
        ? `Dano exato: ${withArticle(event.card)} foi para o topo da taverna.`
        : `${capitalize(withArticle(event.card))} caiu.`
    case 'enemy-revealed':
      return `O próximo inimigo é ${withArticle(event.card)}.`
    case 'damage-suffered':
      return `${who(event.player)} descartou ${totalStrength(event.cards)} para cobrir ${event.attack}.`
    case 'jester-flipped':
      return 'O Coringa trocou sua mão.'
    case 'game-won':
      return 'O castelo é seu.'
    case 'game-lost':
      return describeLoss(event, seat, names)
    // O restante já aparece na mesa ou na dica da vez.
    case 'turn-started':
    case 'shield-raised':
    case 'enemy-attacked':
      return ''
  }
}

const describeEvents = (
  events: readonly SeatEvent[],
  seat: number,
  names: Names,
): string =>
  events
    .map((event) => describeEvent(event, seat, names))
    .filter(Boolean)
    .join(' ')

const byStrength = (a: PlayingCard, b: PlayingCard): number =>
  strengthOf(a) - strengthOf(b) || a.id.localeCompare(b.id)

export interface ViewOptions {
  /** Só existe no solo; na mesa, a tela mostra a dica da vez. */
  readonly attackPreview?: string
  /** Os nomes na ordem dos lugares. */
  readonly names?: Names
}

export const toView = (
  { state, entries }: SeatMatch,
  selected: readonly string[],
  { attackPreview = '', names = [] }: ViewOptions = {},
): GameView => {
  const chosen = state.hand.filter((c) => selected.includes(c.id))
  const suffering = state.phase === 'suffer'
  const myTurn = state.status === 'playing' && state.current === state.seat
  const describe = (events: readonly SeatEvent[]) =>
    describeEvents(events, state.seat, names)
  return {
    status: state.status,
    enemy: enemyView(state.enemy),
    castle: castleView(state),
    table: state.table.map(cardView),
    hand: [...state.hand]
      .sort(byStrength)
      .map((c) => ({ ...cardView(c), selected: selected.includes(c.id) })),
    tavernCount: state.tavernCount,
    discardCount: state.discardCount,
    jesters: state.soloJesters,
    canFlipJester: state.status === 'playing' && state.soloJesters > 0,
    canSelect: myTurn && state.phase !== 'choose-next',
    canYield: myTurn && state.phase === 'play' && canYield(state),
    choosingNext: myTurn && state.phase === 'choose-next',
    hint: hintOf(state, names),
    confirmLabel: suffering ? 'Descartar' : 'Atacar',
    canConfirm: canConfirm(state, chosen),
    preview:
      suffering && chosen.length > 0
        ? `As cartas escolhidas somam ${totalStrength(chosen)} de ${attackOf(state.enemy)}.`
        : attackPreview,
    message: describe(entries.at(-1) ?? []),
    history: historyOf(entries, describe),
    ending: endingOf(state),
  }
}
