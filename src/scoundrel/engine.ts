import { type Card, card, type Random, shuffle } from '../cards'
import type { Rules } from '../journal'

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

export type GameEvent =
  | { readonly type: 'room-dealt'; readonly cards: readonly Card[] }
  | { readonly type: 'room-avoided' }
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

/** Completa a sala a partir do topo do baralho e abre um turno novo. */
const dealRoom = (state: GameState): Accepted => {
  const dungeon = [...state.dungeon]
  const dealt: Card[] = []
  const room = Array.from({ length: ROOM_SIZE }, (_, position) => {
    const kept = state.room[position]
    if (kept) return kept
    const next = dungeon.shift()
    if (next) dealt.push(next)
    return next ?? null
  })
  return {
    ok: true,
    state: { ...state, dungeon, room, facedThisTurn: 0, potionUsedThisTurn: false },
    events: dealt.length > 0 ? [{ type: 'room-dealt', cards: dealt }] : [],
  }
}

export const startGame = (dungeon: readonly Card[]): GameState =>
  dealRoom({
    status: 'playing',
    health: MAX_HEALTH,
    dungeon,
    room: [],
    weapon: null,
    discard: [],
    facedThisTurn: 0,
    potionUsedThisTurn: false,
    avoidedLastRoom: false,
    lastCard: null,
  }).state

export const newGame = (random: Random): GameState =>
  startGame(shuffle(buildDeck(), random))

const avoidRoom = (state: GameState): Result => {
  if (!canAvoid(state)) return { ok: false, reason: 'cannot-avoid' }
  const next = dealRoom({
    ...state,
    dungeon: [...state.dungeon, ...cardsInRoom(state)],
    room: [],
    avoidedLastRoom: true,
  })
  return { ...next, events: [{ type: 'room-avoided' }, ...next.events] }
}

interface Outcome {
  readonly state: GameState
  readonly event: GameEvent
}

const equipWeapon = (state: GameState, picked: Card): Outcome => {
  const replaced = state.weapon ? [state.weapon.card, ...state.weapon.slain] : []
  return {
    state: {
      ...state,
      weapon: { card: picked, slain: [] },
      discard: [...state.discard, ...replaced],
    },
    event: { type: 'weapon-equipped', card: picked },
  }
}

const drinkPotion = (state: GameState, potion: Card): Outcome => {
  const discard = [...state.discard, potion]
  if (state.potionUsedThisTurn) {
    return {
      state: { ...state, discard },
      event: { type: 'potion-wasted', card: potion },
    }
  }
  const health = Math.min(MAX_HEALTH, state.health + potion.value)
  return {
    state: { ...state, health, discard, potionUsedThisTurn: true },
    event: { type: 'potion-drunk', card: potion, healed: health - state.health },
  }
}

const fightMonster = (state: GameState, monster: Card, fight: FightMode): Outcome => {
  const damage = damageFrom(state, monster, fight)
  const health = Math.max(0, state.health - damage)
  const event: GameEvent = { type: 'monster-slain', card: monster, fight, damage }
  if (fight === 'weapon' && state.weapon) {
    const weapon = { ...state.weapon, slain: [...state.weapon.slain, monster] }
    return { state: { ...state, health, weapon }, event }
  }
  return { state: { ...state, health, discard: [...state.discard, monster] }, event }
}

const resolveCard = (state: GameState, picked: Card, fight: FightMode): Outcome => {
  switch (kindOf(picked)) {
    case 'weapon':
      return equipWeapon(state, picked)
    case 'potion':
      return drinkPotion(state, picked)
    case 'monster':
      return fightMonster(state, picked, fight)
  }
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

  const outcome = resolveCard(state, picked, fight)
  const after: GameState = {
    ...outcome.state,
    room: state.room.map((slot) => (slot === picked ? null : slot)),
    facedThisTurn: state.facedThisTurn + 1,
    avoidedLastRoom: false,
    lastCard: picked,
  }

  if (after.health === 0) {
    const lost: GameState = { ...after, status: 'lost' }
    const events = [outcome.event, { type: 'game-lost', score: scoreOf(lost) } as const]
    return { ok: true, state: lost, events }
  }
  if (cardsInRoom(after).length === 0 && after.dungeon.length === 0) {
    const won: GameState = { ...after, status: 'won' }
    const events = [outcome.event, { type: 'game-won', score: scoreOf(won) } as const]
    return { ok: true, state: won, events }
  }
  if (after.facedThisTurn === CARDS_PER_TURN) {
    const next = dealRoom(after)
    return { ...next, events: [outcome.event, ...next.events] }
  }
  return { ok: true, state: after, events: [outcome.event] }
}

export const applyCommand = (state: GameState, command: Command): Result => {
  if (state.status !== 'playing') return { ok: false, reason: 'game-over' }
  return command.type === 'avoid'
    ? avoidRoom(state)
    : takeCard(state, command.cardId, command.fight ?? 'barehanded')
}

export const rules: Rules<GameState, Command, GameEvent> = {
  start: newGame,
  apply: applyCommand,
}
