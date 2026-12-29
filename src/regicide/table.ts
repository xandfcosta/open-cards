import { type Random, shuffle } from '../cards'
import { hasPlays, type Journal, type Match, type Reply } from '../journal'
import type { SavedMatches } from '../saved-match'
import {
  type GameEvent,
  type GameState,
  MAX_PLAYERS,
  type Move,
  type Rejection,
} from './engine'
import { answerRequest, type RequestRejection } from './request'
import { NOBODY, type SeatMatch, seenFrom } from './seat'

const MIN_PLAYERS = 2
const MAX_NAME_LENGTH = 20

export interface Seat {
  readonly userId: string
  readonly name: string
}

export interface TablePlayer {
  readonly name: string
  readonly online: boolean
}

/**
 * O que cada pessoa na sala recebe. `seat` é `NOBODY` para quem não se sentou. `couch`: a mesa
 * aparece na tela de quem a conduz, que não joga, e cada jogador vê só a própria mão.
 */
export type TableUpdate =
  | {
      readonly stage: 'lobby'
      readonly couch: boolean
      readonly seat: number
      readonly players: readonly TablePlayer[]
    }
  | {
      readonly stage: 'playing'
      readonly couch: boolean
      readonly players: readonly TablePlayer[]
      readonly match: SeatMatch
      /** Só depois do fim, quando não há mais segredo: é o que deixa cada um rever a partida. */
      readonly journal?: Journal<GameEvent>
    }
  /** A partida começou sem esta pessoa. */
  | { readonly stage: 'closed' }

export type TableRequest =
  | { readonly type: 'sit'; readonly name: string }
  /** Começa a partida ou, se já houver uma, outra com os mesmos jogadores. */
  | { readonly type: 'start' }

export type TableRejection =
  | RequestRejection
  | 'invalid-name'
  | 'name-taken'
  | 'table-full'
  | 'already-started'
  | 'not-started'
  | 'host-only'
  | 'too-few-players'

type RegicideMatch = Match<GameState, Move, GameEvent, Rejection>

export interface TableSetup {
  /** Quem conduz a mesa. Durante a partida, pode estar em qualquer lugar. */
  readonly hostId: string
  /**
   * Na ordem em que jogam. Antes da partida, na ordem em que chegaram. Sem quem conduz a mesa entre
   * eles, ela é do modo sofá.
   */
  readonly seats: readonly Seat[]
  readonly started: boolean
  /** Sorteia a ordem dos jogadores. */
  readonly random: Random
  matchesFor(
    playerCount: number,
  ): Pick<SavedMatches<GameState, Move, GameEvent, Rejection>, 'open' | 'restart'>
  /** Algo mudou para alguém: hora de guardar a mesa e enviar as atualizações. */
  onChange(): void
}

export interface Table {
  readonly seats: readonly Seat[]
  readonly started: boolean
  /** Quem está conectado agora, sentado ou não. */
  readonly online: ReadonlySet<string>
  /** A partida inteira, com os segredos. Fica no navegador de quem conduz a mesa. */
  readonly journal: Journal<GameEvent> | null
  connect(userId: string): void
  disconnect(userId: string): void
  receive(userId: string, message: unknown): Reply<TableRejection>
  updateFor(userId: string): TableUpdate
}

const refuse = (reason: TableRejection): Reply<TableRejection> => ({ ok: false, reason })

const cleanName = (name: unknown): string | null => {
  if (typeof name !== 'string') return null
  const cleaned = name.replace(/\s+/g, ' ').trim()
  return cleaned.length > 0 && cleaned.length <= MAX_NAME_LENGTH ? cleaned : null
}

const sameName = (a: string, b: string): boolean =>
  a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0

/** A mesa no navegador de quem a conduz: quem está sentado, a partida e o que cada um vê. */
export const createTable = (setup: TableSetup): Table => {
  const { hostId } = setup
  const online = new Set([hostId])
  let seats: readonly Seat[] = setup.seats
  let match: RegicideMatch | null = setup.started
    ? setup.matchesFor(seats.length).open()
    : null

  const seatOf = (userId: string) => seats.findIndex((seat) => seat.userId === userId)
  const isCouch = () => seatOf(hostId) === NOBODY

  const sit = (userId: string, wanted: unknown): Reply<TableRejection> => {
    if (match) return refuse('already-started')
    const name = cleanName(wanted)
    if (!name) return refuse('invalid-name')
    const taken = seats.find((s) => s.userId !== userId && sameName(s.name, name))
    if (taken && online.has(taken.userId)) return refuse('name-taken')
    if (seatOf(userId) !== NOBODY) {
      seats = seats
        .filter((s) => s !== taken)
        .map((s) => (s.userId === userId ? { userId, name } : s))
      return { ok: true }
    }
    // Antes de começar, quem saiu guarda o lugar só enquanto ninguém precisar dele.
    const full = seats.length - (taken ? 1 : 0) >= MAX_PLAYERS
    const kept = seats.filter((s) => s !== taken && (!full || online.has(s.userId)))
    if (kept.length >= MAX_PLAYERS) return refuse('table-full')
    seats = [...kept, { userId, name }]
    return { ok: true }
  }

  /** Todos recebem a partida largada antes da próxima, e assim cada um pode revê-la. */
  const giveUp = () => {
    if (!match || !hasPlays(match.journal)) return
    const move: Move = { player: seatOf(hostId), command: { type: 'give-up' } }
    if (match.send(move).ok) setup.onChange()
  }

  const start = (userId: string): Reply<TableRejection> => {
    if (userId !== hostId) return refuse('host-only')
    if (!match) {
      const present = seats.filter((s) => online.has(s.userId))
      if (present.length < MIN_PLAYERS) return refuse('too-few-players')
      seats = present
    }
    giveUp()
    seats = shuffle(seats, setup.random)
    match = setup.matchesFor(seats.length).restart()
    return { ok: true }
  }

  const answer = (userId: string, message: unknown): Reply<TableRejection> => {
    const { type, name } = (message ?? {}) as Record<string, unknown>
    if (type === 'sit') return sit(userId, name)
    if (type === 'start') return start(userId)
    if (!match) return refuse('not-started')
    return answerRequest(
      match,
      seats.map((s) => s.userId),
      userId,
      message,
    )
  }

  const players = (): TablePlayer[] =>
    seats.map(({ userId, name }) => ({ name, online: online.has(userId) }))

  return {
    get seats() {
      return seats
    },
    get started() {
      return match !== null
    },
    online,
    get journal() {
      return match?.journal ?? null
    },
    connect: (userId) => {
      online.add(userId)
      setup.onChange()
    },
    disconnect: (userId) => {
      online.delete(userId)
      setup.onChange()
    },
    receive: (userId, message) => {
      const reply = answer(userId, message)
      if (reply.ok) setup.onChange()
      return reply
    },
    updateFor: (userId) => {
      const seat = seatOf(userId)
      if (!match) return { stage: 'lobby', couch: isCouch(), seat, players: players() }
      if (seat === NOBODY && userId !== hostId) return { stage: 'closed' }
      const { state } = match.moment
      return {
        stage: 'playing',
        couch: isCouch(),
        players: players(),
        match: seenFrom(seat, state, match.journal),
        ...(state.status === 'playing' ? {} : { journal: match.journal }),
      }
    },
  }
}
