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
export const SETUP: Record<
  number,
  { readonly handSize: number; readonly jesters: number }
> = {
  1: { handSize: 8, jesters: 0 },
  2: { handSize: 7, jesters: 0 },
  3: { handSize: 6, jesters: 1 },
  4: { handSize: 5, jesters: 2 },
}
/** No solo, os Coringas ficam fora do baralho e são virados quando o jogador quiser. */
export const SOLO_JESTERS = 2

const JACK = 11
const QUEEN = 12
const KING = 13
const ACE = 14
const ROYAL_ATTACK: Record<number, number> = { [JACK]: 10, [QUEEN]: 15, [KING]: 20 }
export const MAX_COMBO_TOTAL = 10
export const MAX_COMBO_CARDS = 4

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
  /** Vale a qualquer momento, mesmo na vez de outro. Quem pode pedir é a mesa que decide. */
  | { readonly type: 'give-up' }
  | { readonly type: 'discard'; readonly cardIds: readonly string[] }
  | { readonly type: 'choose-next'; readonly player: number }
  | { readonly type: 'flip-jester' }

export type Medal = 'gold' | 'silver' | 'bronze'

interface Draw {
  readonly player: number
  readonly cards: readonly PlayingCard[]
}

/**
 * Fatos completos: bastam para refazer a partida. Por isso alguns são secretos, como as
 * cartas compradas, e não podem ir a outro jogador sem filtro.
 */
export type GameEvent =
  | {
      readonly type: 'game-started'
      readonly hands: readonly (readonly PlayingCard[])[]
      readonly castle: readonly Card[]
      readonly tavern: readonly PlayingCard[]
      readonly soloJesters: number
    }
  | { readonly type: 'turn-started'; readonly player: number }
  | {
      readonly type: 'cards-played'
      readonly player: number
      readonly cards: readonly PlayingCard[]
    }
  | { readonly type: 'yielded'; readonly player: number }
  | { readonly type: 'immunity-cancelled' }
  /** Vale mesmo contra um inimigo imune: um Coringa pode ativar o escudo depois. */
  | { readonly type: 'shield-raised'; readonly amount: number }
  | { readonly type: 'tavern-healed'; readonly cards: readonly PlayingCard[] }
  | { readonly type: 'cards-drawn'; readonly draws: readonly Draw[] }
  | { readonly type: 'enemy-damaged'; readonly damage: number }
  | { readonly type: 'enemy-defeated'; readonly card: Card; readonly exact: boolean }
  | { readonly type: 'enemy-revealed'; readonly card: Card }
  | { readonly type: 'enemy-attacked'; readonly player: number; readonly attack: number }
  | {
      readonly type: 'damage-suffered'
      readonly player: number
      readonly attack: number
      readonly cards: readonly PlayingCard[]
    }
  | {
      readonly type: 'jester-flipped'
      readonly player: number
      readonly discarded: readonly PlayingCard[]
      readonly remaining: number
    }
  | { readonly type: 'game-won'; readonly medal: Medal | null }
  | {
      readonly type: 'game-lost'
      readonly player: number
      readonly reason: 'cannot-cover-damage' | 'cannot-act'
    }
  /** O jogador desistiu por toda a mesa. Vale como derrota. */
  | { readonly type: 'game-abandoned'; readonly player: number }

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

/** Continua de onde o passo parou e acumula os eventos na ordem em que aconteceram. */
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
export const canYield = ({
  players,
  current,
}: {
  readonly players: readonly Pick<Player, 'yieldedLastTurn'>[]
  readonly current: number
}): boolean => players.some((p, index) => index !== current && !p.yieldedLastTurn)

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

interface Finish extends Pick<GameState, 'status' | 'soloJesters'> {
  readonly players: readonly unknown[]
}

const medalFor = ({ players, soloJesters }: Finish): Medal | null => {
  if (players.length > 1) return null
  if (soloJesters === SOLO_JESTERS) return 'gold'
  return soloJesters === 1 ? 'silver' : 'bronze'
}

export const medalOf = (state: Finish): Medal | null =>
  state.status === 'won' ? medalFor(state) : null

export const freshEnemy = (enemyCard: Card): Enemy => ({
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

const without = <T extends PlayingCard>(
  cards: readonly T[],
  removed: readonly PlayingCard[],
): T[] => {
  const ids = new Set(removed.map((c) => c.id))
  return cards.filter((c) => !ids.has(c.id))
}

const begin = (event: Extract<GameEvent, { type: 'game-started' }>): GameState => {
  const [first, ...castle] = event.castle
  if (!first) throw new Error('O castelo não pode começar vazio')
  return {
    status: 'playing',
    phase: 'play',
    players: event.hands.map((hand) => ({ hand, yieldedLastTurn: false })),
    current: 0,
    enemy: freshEnemy(first),
    castle,
    tavern: event.tavern,
    discard: [],
    table: [],
    soloJesters: event.soloJesters,
  }
}

/** Soma um fato ao estado. É o único lugar em que o estado muda, e nada se decide aqui. */
export const evolve = (state: GameState | null, event: GameEvent): GameState => {
  if (event.type === 'game-started') return begin(event)
  if (!state) throw new Error('A partida precisa começar por game-started')
  const { enemy } = state
  switch (event.type) {
    case 'turn-started':
      return { ...state, current: event.player, phase: 'play' }
    case 'cards-played': {
      const hand = without(handOf(state, event.player), event.cards)
      return {
        ...updatePlayer(state, event.player, { hand, yieldedLastTurn: false }),
        table: [...state.table, ...event.cards],
      }
    }
    case 'yielded':
      return updatePlayer(state, event.player, { yieldedLastTurn: true })
    case 'immunity-cancelled':
      return {
        ...state,
        phase: 'choose-next',
        enemy: { ...enemy, immunityCancelled: true },
      }
    case 'shield-raised':
      return { ...state, enemy: { ...enemy, spades: enemy.spades + event.amount } }
    case 'tavern-healed':
      return {
        ...state,
        tavern: [...state.tavern, ...event.cards],
        discard: without(state.discard, event.cards),
      }
    case 'cards-drawn':
      return event.draws.reduce(
        (after, { player, cards }) => ({
          ...updatePlayer(after, player, { hand: [...handOf(after, player), ...cards] }),
          tavern: without(after.tavern, cards),
        }),
        state,
      )
    case 'enemy-damaged':
      return { ...state, enemy: { ...enemy, damage: enemy.damage + event.damage } }
    case 'enemy-defeated':
      // O último rei fica na mesa, à vista na tela do fim.
      if (state.castle.length === 0) return state
      return {
        ...state,
        table: [],
        tavern: event.exact ? [event.card, ...state.tavern] : state.tavern,
        discard: [...state.discard, ...state.table, ...(event.exact ? [] : [event.card])],
      }
    case 'enemy-revealed':
      return {
        ...state,
        enemy: freshEnemy(event.card),
        castle: without(state.castle, [event.card]),
      }
    case 'enemy-attacked':
      return { ...state, phase: 'suffer' }
    case 'damage-suffered': {
      const hand = without(handOf(state, event.player), event.cards)
      return {
        ...updatePlayer(state, event.player, { hand }),
        discard: [...state.discard, ...event.cards],
      }
    }
    case 'jester-flipped':
      return {
        ...updatePlayer(state, event.player, { hand: [] }),
        discard: [...state.discard, ...event.discarded],
        soloJesters: event.remaining,
      }
    case 'game-won':
      return { ...state, status: 'won' }
    case 'game-lost':
    case 'game-abandoned':
      return { ...state, status: 'lost' }
  }
}

const happen = (state: GameState, event: GameEvent): Step => ({
  state: evolve(state, event),
  events: [event],
})

/** Encerra a partida se o jogador da vez não tem como cumprir a fase atual. */
const checkDefeat = (state: GameState): Step => {
  const player = state.current
  // No solo, um Coringa ainda pode trocar a mão e salvar a partida.
  if (state.soloJesters > 0) return { state, events: [] }
  const hand = currentHand(state)
  if (state.phase === 'play' && hand.length === 0 && !canYield(state)) {
    return happen(state, { type: 'game-lost', player, reason: 'cannot-act' })
  }
  if (state.phase === 'suffer' && totalStrength(hand) < attackOf(state.enemy)) {
    return happen(state, { type: 'game-lost', player, reason: 'cannot-cover-damage' })
  }
  return { state, events: [] }
}

const startTurn = (state: GameState, player: number): Step =>
  then(happen(state, { type: 'turn-started', player }), checkDefeat)

const startNextTurn = (state: GameState): Step =>
  startTurn(state, (state.current + 1) % state.players.length)

const sufferAttack = (state: GameState): Step => {
  const attack = attackOf(state.enemy)
  if (attack === 0) return startNextTurn(state)
  const player = state.current
  return then(happen(state, { type: 'enemy-attacked', player, attack }), checkDefeat)
}

/** Compra uma carta por vez, a partir do jogador da vez, pulando as mãos cheias. */
const drawCards = (state: GameState, amount: number): Step => {
  const limit = handLimit(state)
  const tavern = [...state.tavern]
  const draws = state.players.map((p, player) => ({
    player,
    room: limit - p.hand.length,
    cards: [] as PlayingCard[],
  }))
  let turn = state.current
  let left = amount
  while (left > 0 && draws.some(({ room, cards }) => cards.length < room)) {
    const draw = draws[turn]
    if (draw && draw.cards.length < draw.room) {
      const drawn = tavern.shift()
      if (!drawn) break
      draw.cards.push(drawn)
      left--
    }
    turn = (turn + 1) % draws.length
  }
  return happen(state, {
    type: 'cards-drawn',
    draws: draws
      .filter(({ cards }) => cards.length > 0)
      .map(({ player, cards }) => ({ player, cards })),
  })
}

/** Embaralha o descarte e põe cartas dele no fundo da taverna. */
const healTavern = (state: GameState, amount: number, random: Random): Step => {
  const cards = shuffle(state.discard, random).slice(0, amount)
  return happen(state, { type: 'tavern-healed', cards })
}

const defeatEnemy = (state: GameState): Step => {
  const { enemy } = state
  const exact = enemy.damage === healthOf(enemy)
  const defeated = happen(state, { type: 'enemy-defeated', card: enemy.card, exact })
  const [next] = state.castle
  if (!next) {
    return then(defeated, (s) => happen(s, { type: 'game-won', medal: medalFor(s) }))
  }
  const revealed = then(defeated, (s) =>
    happen(s, { type: 'enemy-revealed', card: next }),
  )
  // Quem derrota o inimigo não sofre dano e joga de novo.
  return then(revealed, (s) => startTurn(s, s.current))
}

const damageEnemy = (state: GameState, damage: number): Step =>
  then(happen(state, { type: 'enemy-damaged', damage }), (s) =>
    s.enemy.damage >= healthOf(s.enemy) ? defeatEnemy(s) : sufferAttack(s),
  )

const attack = (
  state: GameState,
  cards: readonly PlayingCard[],
  random: Random,
): Step => {
  const strength = totalStrength(cards)
  const plays = (suit: Suit) => cards.some((c) => c.suit === suit)
  const activates = (suit: Suit) => plays(suit) && !isImmuneTo(state.enemy, suit)

  let step: Step = { state, events: [] }
  if (plays('spades')) {
    step = then(step, (s) => happen(s, { type: 'shield-raised', amount: strength }))
  }
  // Copas vêm antes de ouros, para que as cartas curadas já possam ser compradas.
  if (activates('hearts')) step = then(step, (s) => healTavern(s, strength, random))
  if (activates('diamonds')) step = then(step, (s) => drawCards(s, strength))
  return then(step, (s) => damageEnemy(s, activates('clubs') ? strength * 2 : strength))
}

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

  const played = happen(state, { type: 'cards-played', player: state.current, cards })
  const isJester = cards[0]?.suit === null
  return accept(
    then(played, (s) =>
      isJester ? happen(s, { type: 'immunity-cancelled' }) : attack(s, cards, random),
    ),
  )
}

const yieldTurn = (state: GameState): Result => {
  if (state.phase !== 'play') return reject('wrong-phase')
  if (!canYield(state)) return reject('cannot-yield')
  return accept(
    then(happen(state, { type: 'yielded', player: state.current }), sufferAttack),
  )
}

const discardForDamage = (state: GameState, cardIds: readonly string[]): Result => {
  if (state.phase !== 'suffer') return reject('wrong-phase')
  const cards = pickFromHand(state, cardIds)
  if (!cards) return reject('card-not-in-hand')
  const attack = attackOf(state.enemy)
  if (totalStrength(cards) < attack) return reject('damage-not-covered')
  const player = state.current
  return accept(
    then(
      happen(state, { type: 'damage-suffered', player, attack, cards }),
      startNextTurn,
    ),
  )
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
  const flipped = happen(state, {
    type: 'jester-flipped',
    player: state.current,
    discarded: currentHand(state),
    remaining: state.soloJesters - 1,
  })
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
  if (command.type === 'give-up') {
    return accept(happen(state, { type: 'game-abandoned', player }))
  }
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

const startGame = (playerCount: number, random: Random): Step => {
  const handSize = SETUP[playerCount]?.handSize
  if (!handSize) throw new RangeError(`Regicide é para 1 a ${MAX_PLAYERS} jogadores`)
  const castle = buildCastle(random)
  const tavern = shuffle(buildTavern(playerCount), random)
  const hands = Array.from({ length: playerCount }, () => tavern.splice(0, handSize))
  const soloJesters = playerCount === 1 ? SOLO_JESTERS : 0
  const event: GameEvent = { type: 'game-started', hands, castle, tavern, soloJesters }
  return { state: evolve(null, event), events: [event] }
}

export const newGame = (playerCount: number, random: Random): GameState =>
  startGame(playerCount, random).state

/** Um comando com quem o enviou. */
export interface Move {
  readonly player: number
  readonly command: Command
}

export const rulesFor = (
  playerCount: number,
): Rules<GameState, Move, GameEvent, Rejection> => ({
  start: (random) => startGame(playerCount, random),
  apply: (state, { player, command }, random) =>
    applyCommand(state, player, command, random),
  evolve,
  giveUp: { player: 0, command: { type: 'give-up' } },
})
