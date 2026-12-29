import { type Card, card, type Random, shuffle } from '../cards'
import type { Moment, Rules } from '../journal'

export const MAX_HEALTH = 20
export const ROOM_SIZE = 4
/** Cartas enfrentadas por turno; a que sobra passa para a próxima sala. */
export const CARDS_PER_TURN = 3

export type Kind = 'monster' | 'weapon' | 'potion'
export type FightMode = 'weapon' | 'barehanded'

export interface EquippedWeapon {
  readonly card: Card
  /** Monstros mortos com esta arma, do primeiro ao mais recente. */
  readonly slain: readonly Card[]
}

export interface GameState {
  readonly status: 'playing' | 'won' | 'lost'
  readonly health: number
  /** O índice 0 é o topo do baralho. */
  readonly dungeon: readonly Card[]
  /** As posições são fixas: `null` é uma carta já enfrentada neste turno. */
  readonly room: readonly (Card | null)[]
  readonly weapon: EquippedWeapon | null
  readonly discard: readonly Card[]
  readonly facedThisTurn: number
  readonly potionUsedThisTurn: boolean
  readonly avoidedLastRoom: boolean
  readonly lastCard: Card | null
}

export type Command =
  | { readonly type: 'avoid' }
  | { readonly type: 'take'; readonly cardId: string; readonly fight?: FightMode }
  | { readonly type: 'give-up' }

/**
 * Fatos completos: bastam para refazer a partida. `game-started` revela a ordem do baralho.
 */
export type GameEvent =
  | { readonly type: 'game-started'; readonly dungeon: readonly Card[] }
  /** Abre um turno. As cartas vão, em ordem, para as posições vazias da sala. */
  | { readonly type: 'room-dealt'; readonly cards: readonly Card[] }
  | { readonly type: 'room-avoided'; readonly cards: readonly Card[] }
  | { readonly type: 'weapon-equipped'; readonly card: Card }
  | { readonly type: 'potion-drunk'; readonly card: Card; readonly healed: number }
  | { readonly type: 'potion-wasted'; readonly card: Card }
  | {
      readonly type: 'monster-slain'
      readonly card: Card
      readonly fight: FightMode
      readonly damage: number
    }
  | { readonly type: 'game-won'; readonly score: number }
  | { readonly type: 'game-lost'; readonly score: number }
  /** Quem jogava desistiu. Vale como derrota. */
  | { readonly type: 'game-abandoned'; readonly score: number }

export type Rejection =
  'game-over' | 'cannot-avoid' | 'card-not-in-room' | 'weapon-unusable'

export interface Accepted {
  readonly ok: true
  readonly state: GameState
  readonly events: readonly GameEvent[]
}

export type Result = Accepted | { readonly ok: false; readonly reason: Rejection }

export const kindOf = ({ suit }: Card): Kind => {
  if (suit === 'diamonds') return 'weapon'
  if (suit === 'hearts') return 'potion'
  return 'monster'
}

export const cardsInRoom = (state: GameState): Card[] =>
  state.room.filter((slot) => slot !== null)

export const buildDeck = (): Card[] => {
  const deck: Card[] = []
  for (let value = 2; value <= 14; value++) {
    deck.push(card('clubs', value), card('spades', value))
    // Figuras e ases vermelhos ficam fora do jogo.
    if (value <= 10) deck.push(card('diamonds', value), card('hearts', value))
  }
  return deck
}

export const canAvoid = (state: GameState): boolean =>
  state.status === 'playing' &&
  state.facedThisTurn === 0 &&
  !state.avoidedLastRoom &&
  cardsInRoom(state).length === ROOM_SIZE

/**
 * Depois do primeiro uso, a arma só alcança monstros estritamente mais fracos que o
 * último morto por ela. O texto original é ambíguo ("lower value (less than equal)").
 */
export const canUseWeapon = ({ weapon }: GameState, monster: Card): boolean => {
  if (!weapon) return false
  const last = weapon.slain.at(-1)
  return !last || monster.value < last.value
}

export const damageFrom = (state: GameState, monster: Card, fight: FightMode): number =>
  fight === 'weapon'
    ? Math.max(0, monster.value - (state.weapon?.card.value ?? 0))
    : monster.value

export const scoreOf = (state: GameState): number => {
  if (state.status === 'lost') {
    return state.dungeon
      .filter((c) => kindOf(c) === 'monster')
      .reduce((score, monster) => score - monster.value, 0)
  }
  const { health, lastCard } = state
  const endedOnPotion = lastCard !== null && kindOf(lastCard) === 'potion'
  return health === MAX_HEALTH && endedOnPotion ? health + lastCard.value : health
}

const begin = (dungeon: readonly Card[]): GameState => ({
  status: 'playing',
  health: MAX_HEALTH,
  dungeon,
  room: Array.from({ length: ROOM_SIZE }, () => null),
  weapon: null,
  discard: [],
  facedThisTurn: 0,
  potionUsedThisTurn: false,
  avoidedLastRoom: false,
  lastCard: null,
})

const fillRoom = (state: GameState, cards: readonly Card[]): GameState => {
  const dealt = [...cards]
  return {
    ...state,
    dungeon: state.dungeon.filter((c) => !cards.some(({ id }) => id === c.id)),
    room: state.room.map((slot) => slot ?? dealt.shift() ?? null),
    facedThisTurn: 0,
    potionUsedThisTurn: false,
  }
}

/** A carta enfrentada sai da sala e conta no turno. */
const faceCard = (state: GameState, faced: Card): GameState => ({
  ...state,
  room: state.room.map((slot) => (slot?.id === faced.id ? null : slot)),
  facedThisTurn: state.facedThisTurn + 1,
  avoidedLastRoom: false,
  lastCard: faced,
})

/** Soma um fato ao estado. É o único lugar em que o estado muda, e nada se decide aqui. */
export const evolve = (state: GameState | null, event: GameEvent): GameState => {
  if (event.type === 'game-started') return begin(event.dungeon)
  if (!state) throw new Error('A partida precisa começar por game-started')
  switch (event.type) {
    case 'room-dealt':
      return fillRoom(state, event.cards)
    case 'room-avoided':
      return {
        ...state,
        dungeon: [...state.dungeon, ...event.cards],
        room: state.room.map(() => null),
        avoidedLastRoom: true,
      }
    case 'weapon-equipped': {
      const replaced = state.weapon ? [state.weapon.card, ...state.weapon.slain] : []
      return {
        ...faceCard(state, event.card),
        weapon: { card: event.card, slain: [] },
        discard: [...state.discard, ...replaced],
      }
    }
    case 'potion-drunk':
      return {
        ...faceCard(state, event.card),
        health: state.health + event.healed,
        discard: [...state.discard, event.card],
        potionUsedThisTurn: true,
      }
    case 'potion-wasted':
      return {
        ...faceCard(state, event.card),
        discard: [...state.discard, event.card],
      }
    case 'monster-slain': {
      const after = {
        ...faceCard(state, event.card),
        health: Math.max(0, state.health - event.damage),
      }
      return event.fight === 'weapon' && state.weapon
        ? {
            ...after,
            weapon: { ...state.weapon, slain: [...state.weapon.slain, event.card] },
          }
        : { ...after, discard: [...state.discard, event.card] }
    }
    case 'game-won':
      return { ...state, status: 'won' }
    case 'game-lost':
    case 'game-abandoned':
      return { ...state, status: 'lost' }
  }
}

const happen = (state: GameState, event: GameEvent): Accepted => ({
  ok: true,
  state: evolve(state, event),
  events: [event],
})

/** Continua de onde o passo parou e acumula os eventos na ordem em que aconteceram. */
const then = (step: Accepted, next: (state: GameState) => Accepted): Accepted => {
  const { state, events } = next(step.state)
  return { ok: true, state, events: [...step.events, ...events] }
}

/** Completa a sala a partir do topo do baralho e abre um turno novo. */
const dealRoom = (state: GameState): Accepted => {
  const missing = ROOM_SIZE - cardsInRoom(state).length
  return happen(state, { type: 'room-dealt', cards: state.dungeon.slice(0, missing) })
}

const openGame = (dungeon: readonly Card[]): Moment<GameState, GameEvent> => {
  const started: GameEvent = { type: 'game-started', dungeon }
  const { state, events } = dealRoom(evolve(null, started))
  return { state, events: [started, ...events] }
}

export const startGame = (dungeon: readonly Card[]): GameState => openGame(dungeon).state

export const newGame = (random: Random): GameState =>
  startGame(shuffle(buildDeck(), random))

const avoidRoom = (state: GameState): Result =>
  canAvoid(state)
    ? then(happen(state, { type: 'room-avoided', cards: cardsInRoom(state) }), dealRoom)
    : { ok: false, reason: 'cannot-avoid' }

/** O que acontece ao enfrentar a carta. */
const outcomeOf = (state: GameState, faced: Card, fight: FightMode): GameEvent => {
  switch (kindOf(faced)) {
    case 'weapon':
      return { type: 'weapon-equipped', card: faced }
    case 'potion': {
      if (state.potionUsedThisTurn) return { type: 'potion-wasted', card: faced }
      const healed = Math.min(faced.value, MAX_HEALTH - state.health)
      return { type: 'potion-drunk', card: faced, healed }
    }
    case 'monster': {
      const damage = damageFrom(state, faced, fight)
      return { type: 'monster-slain', card: faced, fight, damage }
    }
  }
}

/** Os pontos de quem perde agora: os monstros que restam no baralho. */
const lossScore = (state: GameState): number => scoreOf({ ...state, status: 'lost' })

/** Encerra a partida ou o turno, se a última carta enfrentada levou a isso. */
const finishTurn = (state: GameState): Accepted => {
  if (state.health === 0) {
    return happen(state, { type: 'game-lost', score: lossScore(state) })
  }
  if (cardsInRoom(state).length === 0 && state.dungeon.length === 0) {
    return happen(state, { type: 'game-won', score: scoreOf(state) })
  }
  if (state.facedThisTurn === CARDS_PER_TURN) return dealRoom(state)
  return { ok: true, state, events: [] }
}

const takeCard = (state: GameState, cardId: string, fight: FightMode): Result => {
  const picked = cardsInRoom(state).find((c) => c.id === cardId)
  if (!picked) return { ok: false, reason: 'card-not-in-room' }
  if (
    kindOf(picked) === 'monster' &&
    fight === 'weapon' &&
    !canUseWeapon(state, picked)
  ) {
    return { ok: false, reason: 'weapon-unusable' }
  }
  return then(happen(state, outcomeOf(state, picked, fight)), finishTurn)
}

export const applyCommand = (state: GameState, command: Command): Result => {
  if (state.status !== 'playing') return { ok: false, reason: 'game-over' }
  switch (command.type) {
    case 'avoid':
      return avoidRoom(state)
    case 'take':
      return takeCard(state, command.cardId, command.fight ?? 'barehanded')
    case 'give-up':
      return happen(state, { type: 'game-abandoned', score: lossScore(state) })
  }
}

export const rules: Rules<GameState, Command, GameEvent, Rejection> = {
  start: (random) => openGame(shuffle(buildDeck(), random)),
  apply: applyCommand,
  evolve,
  giveUp: { type: 'give-up' },
}
