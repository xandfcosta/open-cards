import { rankOf, type Suit } from '../cards'
import type { Moment } from '../journal'
import {
  applyCommand,
  attackOf,
  type GameEvent,
  type GameState,
  healthOf,
  type Medal,
  medalOf,
  type PlayingCard,
  strengthOf,
  totalStrength,
} from './engine'
import { commandFor } from './selection'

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
 * Tudo o que a tela do jogo solo mostra. Sem `null`: nos signals do Datastar, `null`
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
  readonly hint: string
  readonly confirmLabel: string
  readonly canConfirm: boolean
  readonly preview: string
  readonly message: string
  readonly ending: string
}

const WELCOME = 'Derrote os doze nobres do castelo antes que sua mão acabe.'

const CASTLE_RANKS = [...'JJJJQQQQKKKK']

const SUIT_NAMES: Record<Suit, string> = {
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

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const countCards = (count: number): string =>
  count === 1 ? '1 carta' : `${count} cartas`

const cardView = (c: PlayingCard): CardView => ({
  id: c.id,
  suit: c.suit ?? 'jester',
  rank: c.suit === null ? '' : rankOf(c),
  value: strengthOf(c),
  name: nameOf(c),
})

type Draws = Extract<GameEvent, { type: 'cards-drawn' }>['draws']

const totalDrawn = (draws: Draws): number =>
  draws.reduce((sum, { cards }) => sum + cards.length, 0)

const currentHand = (state: GameState): readonly PlayingCard[] =>
  state.players[state.current]?.hand ?? []

const immuneSuit = ({ enemy }: GameState): Suit | null =>
  enemy.immunityCancelled ? null : enemy.card.suit

const enemyView = (state: GameState): EnemyView => {
  const { enemy } = state
  const suit = immuneSuit(state)
  const health = healthOf(enemy)
  return {
    card: cardView(enemy.card),
    health,
    healthLeft: Math.max(0, health - enemy.damage),
    attack: attackOf(enemy),
    immunity: suit ? `Imune ao poder de ${SUIT_NAMES[suit]}` : 'Sem imunidade',
  }
}

const defeatedCount = ({ castle, status }: GameState): number => {
  const standing = status === 'won' ? 0 : castle.length + 1
  return CASTLE_RANKS.length - standing
}

const castleView = (state: GameState): CastleMark[] => {
  const defeated = defeatedCount(state)
  return CASTLE_RANKS.map((rank, index) => {
    if (index < defeated) return { rank, progress: 'defeated' }
    return { rank, progress: index === defeated ? 'current' : 'waiting' }
  })
}

const previewEvent = (event: GameEvent): string => {
  switch (event.type) {
    case 'enemy-damaged':
      return `${event.damage} de dano`
    case 'tavern-healed':
      return `${countCards(event.cards.length)} do descarte para a taverna`
    case 'cards-drawn':
      return `compra ${countCards(totalDrawn(event.draws))}`
    case 'enemy-defeated':
      return event.exact
        ? 'derrota exata, e o inimigo vai para o topo da taverna'
        : 'derrota o inimigo'
    default:
      return ''
  }
}

/** Testa a escolha no próprio motor. O sorteio fixo não muda nada do que a tela mostra. */
const simulate = (state: GameState, selected: readonly string[]) =>
  applyCommand(state, state.current, commandFor(state, selected), () => 0)

/** O que o ataque escolhido faria, sem nunca mencionar o próximo inimigo. */
const previewAttack = (state: GameState, selected: readonly string[]): string => {
  const result = simulate(state, selected)
  if (!result.ok) return ''
  const effects = result.events.map(previewEvent).filter(Boolean)
  const defeated = result.events.some((e) => e.type === 'enemy-defeated')
  const attack = attackOf(result.state.enemy)
  if (!defeated && attack < attackOf(state.enemy)) {
    effects.push(`o ataque do inimigo cai para ${attack}`)
  }
  const suit = immuneSuit(state)
  const wasted = currentHand(state).some(
    (c) => selected.includes(c.id) && c.suit === suit,
  )
  if (suit && wasted) effects.push(`sem o poder de ${SUIT_NAMES[suit]}`)
  return `${capitalize(effects.join(', '))}.`
}

const previewOf = (state: GameState, selected: readonly string[]): string => {
  if (state.status !== 'playing' || selected.length === 0) return ''
  if (state.phase !== 'suffer') return previewAttack(state, selected)
  const chosen = currentHand(state).filter((c) => selected.includes(c.id))
  return `As cartas escolhidas somam ${totalStrength(chosen)} de ${attackOf(state.enemy)}.`
}

const hintOf = (state: GameState): string => {
  if (state.status !== 'playing') return ''
  const hand = currentHand(state)
  if (state.phase !== 'suffer') {
    return hand.length === 0
      ? 'Sua mão acabou. Vire um Coringa para continuar.'
      : 'Escolha uma carta ou um combo para atacar.'
  }
  const attack = attackOf(state.enemy)
  return totalStrength(hand) < attack
    ? `O inimigo ataca com ${attack} e sua mão não cobre. Vire um Coringa.`
    : `O inimigo ataca com ${attack}. Descarte cartas que somem pelo menos ${attack}.`
}

const endingOf = (state: GameState): string => {
  const medal = medalOf(state)
  if (medal) return MEDAL_TEXT[medal]
  if (state.status !== 'lost') return ''
  return `Inimigos derrotados: ${defeatedCount(state)} de ${CASTLE_RANKS.length}.`
}

const describeEvent = (event: GameEvent): string => {
  switch (event.type) {
    case 'game-started':
      return WELCOME
    case 'tavern-healed':
      return event.cards.length === 0
        ? 'Não havia descarte para devolver à taverna.'
        : `Do descarte para a taverna: ${countCards(event.cards.length)}.`
    case 'cards-drawn': {
      const drawn = totalDrawn(event.draws)
      return drawn === 0
        ? 'Nenhuma carta comprada.'
        : `Você comprou ${countCards(drawn)}.`
    }
    case 'enemy-damaged':
      return `Você causou ${event.damage} de dano.`
    case 'enemy-defeated':
      return event.exact
        ? `Dano exato: ${withArticle(event.card)} foi para o topo da taverna.`
        : `${capitalize(withArticle(event.card))} caiu.`
    case 'enemy-revealed':
      return `Agora enfrente ${withArticle(event.card)}.`
    case 'damage-suffered':
      return `Você descartou ${totalStrength(event.cards)} para cobrir ${event.attack}.`
    case 'jester-flipped':
      return 'O Coringa trocou sua mão.'
    case 'game-won':
      return 'O castelo é seu.'
    case 'game-lost':
      return event.reason === 'cannot-act'
        ? 'Você ficou sem cartas para jogar.'
        : 'Sua mão não cobre o ataque. Você morreu.'
    default:
      return ''
  }
}

const describeEvents = (events: readonly GameEvent[]): string =>
  events.map(describeEvent).filter(Boolean).join(' ')

const byStrength = (a: PlayingCard, b: PlayingCard): number =>
  strengthOf(a) - strengthOf(b) || a.id.localeCompare(b.id)

export const toView = (
  { state, events }: Moment<GameState, GameEvent>,
  selected: readonly string[],
): GameView => ({
  status: state.status,
  enemy: enemyView(state),
  castle: castleView(state),
  table: state.table.map(cardView),
  hand: [...currentHand(state)]
    .sort(byStrength)
    .map((c) => ({ ...cardView(c), selected: selected.includes(c.id) })),
  tavernCount: state.tavern.length,
  discardCount: state.discard.length,
  jesters: state.soloJesters,
  canFlipJester: state.status === 'playing' && state.soloJesters > 0,
  hint: hintOf(state),
  confirmLabel: state.phase === 'suffer' ? 'Descartar' : 'Atacar',
  canConfirm: simulate(state, selected).ok,
  preview: previewOf(state, selected),
  message: describeEvents(events),
  ending: endingOf(state),
})
