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
import { NOBODY, type SeatEvent, type SeatMatch, type SeatState } from './seat'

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
  /** O ataque sem os escudos. */
  readonly fullAttack: number
  readonly immunity: string
  readonly immuneTo: Suit | 'none'
}

export interface CastleMark {
  readonly rank: string
  readonly progress: 'defeated' | 'current' | 'waiting'
}

/** Troca as cartas de um fato pelas da tela: a do motor tem `null` no naipe do Coringa. */
type Shown<T> = T extends PlayingCard
  ? CardView
  : T extends readonly (infer Item)[]
    ? readonly Shown<Item>[]
    : T extends object
      ? { readonly [Key in keyof T]: Shown<T[Key]> }
      : T

/** O que a mesa anima. A preparação fica de fora: ela aparece pronta. */
export type Move = Shown<Exclude<SeatEvent, { type: 'game-started' }>>

export interface EndingView {
  readonly title: string
  readonly text: string
}

/**
 * Tudo o que a tela mostra a um jogador. Sem `null`: nos signals do Datastar, `null`
 * significa "remover a chave".
 */
export interface GameView {
  readonly match: string
  /** Quantas jogadas já houve. A mesa só anima a que vem logo depois da última que mostrou. */
  readonly step: number
  readonly moves: readonly Move[]
  readonly seat: number
  readonly status: GameState['status']
  readonly enemy: EnemyView
  readonly castle: readonly CastleMark[]
  readonly table: readonly CardView[]
  readonly hand: readonly HandCardView[]
  readonly tavernCount: number
  readonly discardCount: number
  readonly jesters: number
  readonly canFlipJester: boolean
  readonly myTurn: boolean
  readonly canSelect: boolean
  readonly canYield: boolean
  readonly choosingNext: boolean
  /** O jogador precisa descartar para cobrir o ataque. */
  readonly suffering: boolean
  readonly hint: string
  readonly confirmLabel: string
  readonly canConfirm: boolean
  readonly preview: string
  /** O dano que o ataque escolhido faria. Zero quando não se sabe. */
  readonly strike: number
  /** O aviso de que é com este jogador. Vazio fora da vez, no solo e ao rever. */
  readonly cue: string
  /** O aviso chegou com esta jogada. Recarregar a página não o torna novo. */
  readonly cueIsNew: boolean
  readonly message: string
  readonly history: readonly HistoryLine[]
  readonly ending: EndingView
}

const WELCOME = 'Doze nobres guardam o castelo. Derrube todos.'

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

export const nameAt = (names: Names, player: number): string =>
  names[player] ?? `Jogador ${player + 1}`

export const cardView = (c: PlayingCard): CardView => ({
  id: c.id,
  suit: c.suit ?? 'jester',
  rank: c.suit === null ? '' : rankOf(c),
  value: strengthOf(c),
  name: nameOf(c),
})

const movesOf = (events: readonly SeatEvent[]): Move[] =>
  events.flatMap((event): Move[] => {
    switch (event.type) {
      case 'game-started':
        return []
      case 'cards-played':
      case 'damage-suffered':
        return [{ ...event, cards: event.cards.map(cardView) }]
      case 'jester-flipped':
        return [{ ...event, discarded: event.discarded.map(cardView) }]
      case 'cards-drawn':
        return [
          {
            ...event,
            draws: event.draws.map(({ player, count, cards = [] }) => ({
              player,
              count,
              cards: cards.map(cardView),
            })),
          },
        ]
      case 'enemy-defeated':
      case 'enemy-revealed':
        return [{ ...event, card: cardView(event.card) }]
      default:
        return [event]
    }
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
    fullAttack: strengthOf(enemy.card),
    immunity: suit ? `Imune a ${SUIT_NAMES[suit]}` : 'Sem imunidade',
    immuneTo: suit ?? 'none',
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

/** O que se espera de quem está na vez, dito aos outros. */
const hintAbout = ({ phase, enemy }: SeatState, name: string): string => {
  switch (phase) {
    case 'play':
      return `Vez de ${name}.`
    case 'suffer':
      return `${name} precisa cobrir um ataque de ${attackOf(enemy)}.`
    case 'choose-next':
      return `${name} escolhe quem joga em seguida.`
  }
}

const hintOf = (state: SeatState, names: Names): string => {
  const { hand, seat, current, phase } = state
  if (state.status !== 'playing') return ''
  if (current !== seat) return hintAbout(state, nameAt(names, current))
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

const endingOf = (state: SeatState): EndingView => {
  const medal = medalOf(state)
  if (state.status === 'won')
    return {
      title: 'Vitória',
      text: medal ? MEDAL_TEXT[medal] : 'Os doze nobres caíram, e o castelo é de vocês.',
    }
  if (state.status !== 'lost') return { title: '', text: '' }
  const left = CASTLE_RANKS.length - defeatedCount(state)
  return {
    title: state.players.length > 1 ? 'Vocês caíram' : 'Você caiu',
    text: `${left === 1 ? 'Faltou 1 nobre' : `Faltaram ${left} nobres`} para tomar o castelo.`,
  }
}

const POWER_TEXT: Record<Suit, (strength: number) => string> = {
  spades: (strength) => `Espadas tiram ${strength} do ataque do inimigo`,
  hearts: (strength) => `Copas devolvem até ${strength} do descarte à taverna`,
  diamonds: (strength) => `Ouros compram até ${strength}`,
  clubs: () => 'Paus dobram o dano',
}

/** O que as cartas escolhidas fazem, só pela regra dos naipes: serve a quem não vê o baralho. */
const powersOf = (
  { phase, enemy }: SeatState,
  chosen: readonly PlayingCard[],
): string => {
  if (phase !== 'play' || chosen.length === 0) return ''
  if (chosen.some(({ suit }) => suit === null))
    return 'O Coringa acaba com a imunidade, e você escolhe quem joga em seguida.'
  const strength = totalStrength(chosen)
  const suits = [...new Set(chosen.flatMap(({ suit }) => suit ?? []))]
  const powers = suits.map((suit) =>
    suit === immuneSuit(enemy)
      ? `${capitalize(SUIT_NAMES[suit])} não têm poder contra este inimigo`
      : POWER_TEXT[suit](strength),
  )
  return `Ataque de ${strength}. ${powers.join('. ')}.`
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
    case 'game-abandoned':
      // No modo sofá quem conduz a mesa não joga, e é ele quem encerra.
      if (event.player === NOBODY) return 'A mesa desistiu da partida.'
      return `${who(event.player)} desistiu da partida.`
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

/** O que o motor diz que o ataque escolhido faria. */
export interface Forecast {
  readonly text: string
  readonly damage: number
}

const NO_FORECAST: Forecast = { text: '', damage: 0 }

export interface ViewOptions {
  /** Só existe no solo; na mesa, a tela explica o poder dos naipes. */
  readonly forecast?: Forecast
  /** Os nomes na ordem dos lugares. */
  readonly names?: Names
  readonly cue?: string
  readonly cueIsNew?: boolean
}

export const toView = (
  { id, state, entries }: SeatMatch,
  selected: readonly string[],
  { forecast = NO_FORECAST, names = [], cue = '', cueIsNew = false }: ViewOptions = {},
): GameView => {
  const chosen = state.hand.filter((c) => selected.includes(c.id))
  const suffering = state.phase === 'suffer'
  const myTurn = state.status === 'playing' && state.current === state.seat
  const describe = (events: readonly SeatEvent[]) =>
    describeEvents(events, state.seat, names)
  return {
    match: id,
    step: entries.length,
    moves: movesOf(entries.at(-1) ?? []),
    seat: state.seat,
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
    myTurn,
    canSelect: myTurn && state.phase !== 'choose-next',
    canYield: myTurn && state.phase === 'play' && canYield(state),
    choosingNext: myTurn && state.phase === 'choose-next',
    suffering: myTurn && suffering,
    hint: hintOf(state, names),
    confirmLabel: myTurn && suffering ? 'Descartar' : 'Atacar',
    canConfirm: canConfirm(state, chosen),
    preview:
      suffering && chosen.length > 0
        ? `As cartas escolhidas somam ${totalStrength(chosen)} de ${attackOf(state.enemy)}.`
        : forecast.text || (myTurn ? powersOf(state, chosen) : ''),
    strike: forecast.damage,
    cue,
    cueIsNew,
    message: describe(entries.at(-1) ?? []),
    history: historyOf(entries, describe),
    ending: endingOf(state),
  }
}
