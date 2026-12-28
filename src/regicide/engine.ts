import { type Card, card, type Random, type Suit, shuffle } from '../cards'
import type { Rules } from '../journal'

export interface Jester {
  readonly id: string
  readonly suit: null
  readonly value: 0
}

export type PlayingCard = Card | Jester

export const MAX_PLAYERS = 4
/** Mão máxima e Coringas na taverna, pelo número de jogadores. */
const SETUP: Record<number, { readonly handSize: number; readonly jesters: number }> = {
  1: { handSize: 8, jesters: 0 },
  2: { handSize: 7, jesters: 0 },
  3: { handSize: 6, jesters: 1 },
  4: { handSize: 5, jesters: 2 },
}
/** No solo, os Coringas ficam fora do baralho e são virados quando o jogador quiser. */
const SOLO_JESTERS = 2

const JACK = 11
const QUEEN = 12
const KING = 13
const ACE = 14
const ROYAL_ATTACK: Record<number, number> = { [JACK]: 10, [QUEEN]: 15, [KING]: 20 }
const MAX_COMBO_TOTAL = 10
const MAX_COMBO_CARDS = 4

export interface Player {
  readonly hand: readonly PlayingCard[]
  readonly yieldedLastTurn: boolean
}

export interface Enemy {
  readonly card: Card
  readonly damage: number
  /** Soma das espadas jogadas, mesmo com imunidade: um Coringa pode ativá-las depois. */
  readonly spades: number
  readonly immunityCancelled: boolean
}

/**
 * - `play`: o jogador da vez joga cartas ou passa
 * - `suffer`: o jogador da vez descarta para cobrir o ataque
 * - `choose-next`: quem jogou o Coringa escolhe o próximo jogador
 */
export type Phase = 'play' | 'suffer' | 'choose-next'

export interface GameState {
  readonly status: 'playing' | 'won' | 'lost'
  readonly phase: Phase
  readonly players: readonly Player[]
  readonly current: number
  readonly enemy: Enemy
  /** Inimigos que ainda virão. O índice 0 é o topo, aqui e no baralho da taverna. */
  readonly castle: readonly Card[]
  readonly tavern: readonly PlayingCard[]
  readonly discard: readonly PlayingCard[]
  /** Cartas jogadas contra o inimigo atual. */
  readonly table: readonly PlayingCard[]
  readonly soloJesters: number
}

export type Command =
  | { readonly type: 'play'; readonly cardIds: readonly string[] }
  | { readonly type: 'yield' }
  | { readonly type: 'discard'; readonly cardIds: readonly string[] }
  | { readonly type: 'choose-next'; readonly player: number }
  | { readonly type: 'flip-jester' }

export type Medal = 'gold' | 'silver' | 'bronze'

/** Os eventos são públicos: nunca revelam cartas compradas nem o conteúdo de uma mão. */
export type GameEvent =
  | {
      readonly type: 'cards-played'
      readonly player: number
      readonly cards: readonly PlayingCard[]
    }
  | { readonly type: 'immunity-cancelled' }
  | { readonly type: 'tavern-healed'; readonly count: number }
  /** Quantas cartas cada jogador comprou, na ordem dos jogadores. */
  | { readonly type: 'cards-drawn'; readonly counts: readonly number[] }
  | { readonly type: 'enemy-damaged'; readonly damage: number }
  | { readonly type: 'enemy-defeated'; readonly card: Card; readonly exact: boolean }
  | { readonly type: 'enemy-revealed'; readonly card: Card }
  | { readonly type: 'yielded'; readonly player: number }
  | {
      readonly type: 'damage-suffered'
      readonly player: number
      readonly attack: number
      readonly cards: readonly PlayingCard[]
    }
  | { readonly type: 'jester-flipped'; readonly remaining: number }
  | { readonly type: 'turn-started'; readonly player: number }
  | { readonly type: 'game-won'; readonly medal: Medal | null }
  | {
      readonly type: 'game-lost'
      readonly player: number
      readonly reason: 'cannot-cover-damage' | 'cannot-act'
    }

export type Rejection =
  | 'game-over'
  | 'not-your-turn'
  | 'wrong-phase'
  | 'card-not-in-hand'
  | 'invalid-play'
  | 'cannot-yield'
  | 'damage-not-covered'
  | 'no-such-player'
  | 'no-jester-left'

interface Step {
  readonly state: GameState
  readonly events: readonly GameEvent[]
}

export type Result =
  ({ readonly ok: true } & Step) | { readonly ok: false; readonly reason: Rejection }

const accept = (step: Step): Result => ({ ok: true, ...step })
const reject = (reason: Rejection): Result => ({ ok: false, reason })

/** Aplica o próximo passo e acumula os eventos na ordem em que aconteceram. */
const then = (step: Step, next: (state: GameState) => Step): Step => {
  const { state, events } = next(step.state)
  return { state, events: [...step.events, ...events] }
}

export const jester = (number: number): Jester => ({
  id: `jester-${number}`,
  suit: null,
  value: 0,
})

/** Quanto a carta vale para atacar ou para cobrir dano. */
export const strengthOf = ({ value }: PlayingCard): number =>
  value === ACE ? 1 : (ROYAL_ATTACK[value] ?? value)

export const totalStrength = (cards: readonly PlayingCard[]): number =>
  cards.reduce((total, c) => total + strengthOf(c), 0)

export const healthOf = (enemy: Enemy): number => strengthOf(enemy.card) * 2

const isImmuneTo = (enemy: Enemy, suit: Suit): boolean =>
  !enemy.immunityCancelled && enemy.card.suit === suit

/** O ataque do inimigo, já descontadas as espadas que valem contra ele. */
export const attackOf = (enemy: Enemy): number => {
  const shield = isImmuneTo(enemy, 'spades') ? 0 : enemy.spades
  return Math.max(0, strengthOf(enemy.card) - shield)
}

export const handLimit = (state: GameState): number =>
  SETUP[state.players.length]?.handSize ?? 0

const handOf = (state: GameState, player: number): readonly PlayingCard[] =>
  state.players[player]?.hand ?? []

const currentHand = (state: GameState): readonly PlayingCard[] =>
  handOf(state, state.current)

/** O jogador não pode passar se todos os outros passaram; sozinho, nunca pode. */
export const canYield = (state: GameState): boolean =>
  state.players.some((p, index) => index !== state.current && !p.yieldedLastTurn)

export const isValidPlay = (cards: readonly PlayingCard[]): boolean => {
  if (cards.length === 1) return true
  if (cards.length === 0 || cards.some((c) => c.suit === null)) return false
  // Um Ás acompanha exatamente uma carta, que pode ser outro Ás.
  if (cards.some((c) => c.value === ACE)) return cards.length === 2
  return (
    cards.length <= MAX_COMBO_CARDS &&
    cards.every((c) => c.value === cards[0]?.value) &&
    totalStrength(cards) <= MAX_COMBO_TOTAL
  )
}

export const medalOf = (state: GameState): Medal | null => {
  if (state.status !== 'won' || state.players.length > 1) return null
  if (state.soloJesters === SOLO_JESTERS) return 'gold'
  return state.soloJesters === 1 ? 'silver' : 'bronze'
}

const freshEnemy = (enemyCard: Card): Enemy => ({
  card: enemyCard,
  damage: 0,
  spades: 0,
  immunityCancelled: false,
})

const updatePlayer = (
  state: GameState,
  player: number,
  change: Partial<Player>,
): GameState => ({
  ...state,
  players: state.players.map((p, index) => (index === player ? { ...p, ...change } : p)),
})

const removeCards = (
  hand: readonly PlayingCard[],
  removed: readonly PlayingCard[],
): PlayingCard[] => hand.filter((c) => !removed.includes(c))

const lose = (state: GameState, reason: 'cannot-cover-damage' | 'cannot-act'): Step => ({
  state: { ...state, status: 'lost' },
  events: [{ type: 'game-lost', player: state.current, reason }],
})

/** Encerra a partida se o jogador da vez não tem como cumprir a fase atual. */
const checkDefeat = (state: GameState): Step => {
  const alive: Step = { state, events: [] }
  // No solo, um Coringa ainda pode trocar a mão e salvar a partida.
  if (state.soloJesters > 0) return alive
  const hand = currentHand(state)
  if (state.phase === 'play' && hand.length === 0 && !canYield(state)) {
    return lose(state, 'cannot-act')
  }
  if (state.phase === 'suffer' && totalStrength(hand) < attackOf(state.enemy)) {
    return lose(state, 'cannot-cover-damage')
  }
  return alive
}

const startTurn = (state: GameState, player: number): Step =>
  then(
    {
      state: { ...state, current: player, phase: 'play' },
      events: [{ type: 'turn-started', player }],
    },
    checkDefeat,
  )

const startNextTurn = (state: GameState): Step =>
  startTurn(state, (state.current + 1) % state.players.length)

const sufferAttack = (state: GameState): Step =>
  attackOf(state.enemy) === 0
    ? startNextTurn(state)
    : checkDefeat({ ...state, phase: 'suffer' })

/** Compra uma carta por vez, a partir do jogador da vez, pulando as mãos cheias. */
const drawCards = (state: GameState, amount: number): Step => {
  const limit = handLimit(state)
  const tavern = [...state.tavern]
  const hands = state.players.map((p) => [...p.hand])
  let player = state.current
  let left = amount
  while (left > 0 && hands.some((hand) => hand.length < limit)) {
    const hand = hands[player]
    if (hand && hand.length < limit) {
      const drawn = tavern.shift()
      if (!drawn) break
      hand.push(drawn)
      left--
    }
    player = (player + 1) % hands.length
  }
  const counts = hands.map((hand, index) => hand.length - handOf(state, index).length)
  return {
    state: {
      ...state,
      tavern,
      players: state.players.map((p, index) => ({ ...p, hand: hands[index] ?? [] })),
    },
    events: [{ type: 'cards-drawn', counts }],
  }
}

/** Embaralha o descarte e põe cartas dele no fundo da taverna, sem revelar quais. */
const healTavern = (state: GameState, amount: number, random: Random): Step => {
  const shuffled = shuffle(state.discard, random)
  const healed = shuffled.slice(0, amount)
  return {
    state: {
      ...state,
      tavern: [...state.tavern, ...healed],
      discard: shuffled.slice(amount),
    },
    events: [{ type: 'tavern-healed', count: healed.length }],
  }
}

const defeatEnemy = (state: GameState): Step => {
  const { enemy } = state
  const exact = enemy.damage === healthOf(enemy)
  const defeated: GameEvent = { type: 'enemy-defeated', card: enemy.card, exact }
  const [next, ...castle] = state.castle
  if (!next) {
    const won: GameState = { ...state, status: 'won' }
    return { state: won, events: [defeated, { type: 'game-won', medal: medalOf(won) }] }
  }
  const revealed: Step = {
    state: {
      ...state,
      castle,
      enemy: freshEnemy(next),
      table: [],
      tavern: exact ? [enemy.card, ...state.tavern] : state.tavern,
      discard: [...state.discard, ...state.table, ...(exact ? [] : [enemy.card])],
    },
    events: [defeated, { type: 'enemy-revealed', card: next }],
  }
  // Quem derrota o inimigo não sofre dano e joga de novo.
  return then(revealed, (s) => startTurn(s, s.current))
}

const damageEnemy = (state: GameState, damage: number): Step => {
  const enemy = { ...state.enemy, damage: state.enemy.damage + damage }
  const hit: Step = {
    state: { ...state, enemy },
    events: [{ type: 'enemy-damaged', damage }],
  }
  return then(hit, enemy.damage >= healthOf(enemy) ? defeatEnemy : sufferAttack)
}

const attack = (
  state: GameState,
  cards: readonly PlayingCard[],
  random: Random,
): Step => {
  const strength = totalStrength(cards)
  const { enemy } = state
  const plays = (suit: Suit) => cards.some((c) => c.suit === suit)
  const activates = (suit: Suit) => plays(suit) && !isImmuneTo(enemy, suit)

  const spades = enemy.spades + (plays('spades') ? strength : 0)
  let step: Step = { state: { ...state, enemy: { ...enemy, spades } }, events: [] }
  // Copas vêm antes de ouros, para que as cartas curadas já possam ser compradas.
  if (activates('hearts')) step = then(step, (s) => healTavern(s, strength, random))
  if (activates('diamonds')) step = then(step, (s) => drawCards(s, strength))
  return then(step, (s) => damageEnemy(s, activates('clubs') ? strength * 2 : strength))
}

const cancelImmunity = (state: GameState): Step => ({
  state: {
    ...state,
    phase: 'choose-next',
    enemy: { ...state.enemy, immunityCancelled: true },
  },
  events: [{ type: 'immunity-cancelled' }],
})

/** As cartas pedidas, ou `null` se alguma não está na mão ou veio repetida. */
const pickFromHand = (
  state: GameState,
  cardIds: readonly string[],
): PlayingCard[] | null => {
  const picked = currentHand(state).filter((c) => cardIds.includes(c.id))
  return picked.length === cardIds.length ? picked : null
}

const playCards = (
  state: GameState,
  cardIds: readonly string[],
  random: Random,
): Result => {
  if (state.phase !== 'play') return reject('wrong-phase')
  const cards = pickFromHand(state, cardIds)
  if (!cards) return reject('card-not-in-hand')
  if (!isValidPlay(cards)) return reject('invalid-play')

  const player = state.current
  const hand = removeCards(currentHand(state), cards)
  const played: Step = {
    state: {
      ...updatePlayer(state, player, { hand, yieldedLastTurn: false }),
      table: [...state.table, ...cards],
    },
    events: [{ type: 'cards-played', player, cards }],
  }
  const isJester = cards[0]?.suit === null
  return accept(
    then(played, (s) => (isJester ? cancelImmunity(s) : attack(s, cards, random))),
  )
}

const yieldTurn = (state: GameState): Result => {
  if (state.phase !== 'play') return reject('wrong-phase')
  if (!canYield(state)) return reject('cannot-yield')
  const yielded: Step = {
    state: updatePlayer(state, state.current, { yieldedLastTurn: true }),
    events: [{ type: 'yielded', player: state.current }],
  }
  return accept(then(yielded, sufferAttack))
}

const discardForDamage = (state: GameState, cardIds: readonly string[]): Result => {
  if (state.phase !== 'suffer') return reject('wrong-phase')
  const cards = pickFromHand(state, cardIds)
  if (!cards) return reject('card-not-in-hand')
  const attackValue = attackOf(state.enemy)
  if (totalStrength(cards) < attackValue) return reject('damage-not-covered')

  const player = state.current
  const hand = removeCards(currentHand(state), cards)
  const suffered: Step = {
    state: {
      ...updatePlayer(state, player, { hand }),
      discard: [...state.discard, ...cards],
    },
    events: [{ type: 'damage-suffered', player, attack: attackValue, cards }],
  }
  return accept(then(suffered, startNextTurn))
}

const chooseNext = (state: GameState, player: number): Result => {
  if (state.phase !== 'choose-next') return reject('wrong-phase')
  if (!state.players[player]) return reject('no-such-player')
  return accept(startTurn(state, player))
}

/** Só no solo: troca a mão inteira. Não é compra de ouros nem cancela a imunidade. */
const flipJester = (state: GameState): Result => {
  if (state.phase === 'choose-next') return reject('wrong-phase')
  if (state.soloJesters === 0) return reject('no-jester-left')
  const remaining = state.soloJesters - 1
  const flipped: Step = {
    state: {
      ...updatePlayer(state, state.current, { hand: [] }),
      discard: [...state.discard, ...currentHand(state)],
      soloJesters: remaining,
    },
    events: [{ type: 'jester-flipped', remaining }],
  }
  const refilled = then(flipped, (s) => drawCards(s, handLimit(s)))
  return accept(then(refilled, checkDefeat))
}

/**
 * Aplica o comando de um jogador. `random` só é usado para embaralhar o descarte nas
 * copas, então quem roda o motor é a única fonte de sorte da partida.
 */
export const applyCommand = (
  state: GameState,
  player: number,
  command: Command,
  random: Random,
): Result => {
  if (state.status !== 'playing') return reject('game-over')
  if (player !== state.current) return reject('not-your-turn')
  switch (command.type) {
    case 'play':
      return playCards(state, command.cardIds, random)
    case 'yield':
      return yieldTurn(state)
    case 'discard':
      return discardForDamage(state, command.cardIds)
    case 'choose-next':
      return chooseNext(state, command.player)
    case 'flip-jester':
      return flipJester(state)
  }
}

const SUITS: readonly Suit[] = ['clubs', 'spades', 'diamonds', 'hearts']

export const buildCastle = (random: Random): Card[] =>
  [JACK, QUEEN, KING].flatMap((value) =>
    shuffle(
      SUITS.map((suit) => card(suit, value)),
      random,
    ),
  )

export const buildTavern = (playerCount: number): PlayingCard[] => {
  const values = [2, 3, 4, 5, 6, 7, 8, 9, 10, ACE]
  const cards = SUITS.flatMap((suit) => values.map((value) => card(suit, value)))
  const jesters = Array.from({ length: SETUP[playerCount]?.jesters ?? 0 }, (_, i) =>
    jester(i + 1),
  )
  return [...cards, ...jesters]
}

export const newGame = (playerCount: number, random: Random): GameState => {
  const handSize = SETUP[playerCount]?.handSize
  if (!handSize) throw new RangeError(`Regicide é para 1 a ${MAX_PLAYERS} jogadores`)
  const [first, ...castle] = buildCastle(random)
  if (!first) throw new Error('O castelo não pode começar vazio')
  const tavern = shuffle(buildTavern(playerCount), random)
  const players = Array.from({ length: playerCount }, () => ({
    hand: tavern.splice(0, handSize),
    yieldedLastTurn: false,
  }))
  return {
    status: 'playing',
    phase: 'play',
    players,
    current: 0,
    enemy: freshEnemy(first),
    castle,
    tavern,
    discard: [],
    table: [],
    soloJesters: playerCount === 1 ? SOLO_JESTERS : 0,
  }
}

/** Um comando com quem o enviou, como o diário da partida o guarda. */
export interface Move {
  readonly player: number
  readonly command: Command
}

export const rulesFor = (playerCount: number): Rules<GameState, Move, GameEvent> => ({
  start: (random) => newGame(playerCount, random),
  apply: (state, { player, command }, random) =>
    applyCommand(state, player, command, random),
})
