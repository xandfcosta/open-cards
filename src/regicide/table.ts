import { type Random, shuffle } from '../cards'
import { hasPlays, type Journal, type Match, type Reply } from '../journal'
import type { SavedMatches } from '../saved-match'
import { botCommand } from './bot'
import {
  type GameEvent,
  type GameState,
  MAX_PLAYERS,
  type Move,
  type Rejection,
} from './engine'
import { answerRequest, type RequestRejection } from './request'
import { NOBODY, type SeatMatch, seenFrom } from './seat'

export const MIN_PLAYERS = 2
const MAX_NAME_LENGTH = 20

export interface Seat {
  readonly userId: string
  readonly name: string
}

export interface TablePlayer {
  readonly name: string
  readonly online: boolean
  /** Joga por quem saiu, até a pessoa voltar. */
  readonly bot: boolean
}

/** Quem começa, recomeça e larga a partida. */
export interface Leadership {
  /** Se é quem recebe a atualização. */
  readonly leads: boolean
  /** O nome de quem lidera. Vazio se não há ninguém sentado e presente. */
  readonly leader: string
}

/**
 * O que cada pessoa na sala recebe. `seat` é `NOBODY` para quem não se sentou. `couch`: a mesa
 * aparece na tela de quem a conduz, que não joga, e cada jogador vê só a própria mão.
 */
export type TableUpdate =
  | (Leadership & {
      readonly stage: 'lobby'
      readonly couch: boolean
      readonly seat: number
      readonly players: readonly TablePlayer[]
    })
  | (Leadership & {
      readonly stage: 'playing'
      readonly couch: boolean
      readonly players: readonly TablePlayer[]
      readonly match: SeatMatch
      /** Só depois do fim, quando não há mais segredo: é o que deixa cada um rever a partida. */
      readonly journal?: Journal<GameEvent>
    })
  /** A partida começou sem esta pessoa. `waiting`: ela entra na próxima. `ended`: não há próxima. */
  | { readonly stage: 'closed'; readonly waiting: boolean; readonly ended?: true }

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
  /** Quem jogava aqui e perdeu o começo da partida atual. */
  readonly waiting?: readonly Seat[]
  readonly leaderId?: string | null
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
  readonly waiting: readonly Seat[]
  readonly leaderId: string | null
  /** Os ausentes por quem um bot joga. */
  readonly bots: ReadonlySet<string>
  /** Se a vez é de um bot, e há alguém na mesa para jogar com ele. */
  readonly botTurn: boolean
  /** Quem está conectado agora, sentado ou não. */
  readonly online: ReadonlySet<string>
  /** A partida inteira, com os segredos. Fica no navegador de quem conduz a mesa. */
  readonly journal: Journal<GameEvent> | null
  connect(userId: string): void
  disconnect(userId: string): void
  /** Deixa um bot no lugar de quem saiu da partida. */
  handOver(userId: string): void
  /** O bot da vez faz uma jogada. */
  playBot(): void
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
  const bots = new Set<string>()
  let seats: readonly Seat[] = setup.seats
  let waiting: readonly Seat[] = setup.waiting ?? []
  /** Quem se sentou primeiro. Vale enquanto estiver presente. */
  let leader = setup.leaderId ?? setup.seats[0]?.userId ?? null
  let match: RegicideMatch | null = setup.started
    ? setup.matchesFor(seats.length).open()
    : null

  const seatOf = (userId: string) => seats.findIndex((seat) => seat.userId === userId)
  const isCouch = () => seatOf(hostId) === NOBODY
  const isOnline = ({ userId }: Seat) => online.has(userId)

  /**
   * No modo sofá quem conduz é uma TV, e ninguém quer se levantar até ela: um dos jogadores lidera
   * pelo celular. Se ele sai, outro assume.
   */
  const leaderSeat = (): Seat | undefined => {
    if (!isCouch()) return seats[seatOf(hostId)]
    const present = seats.filter(isOnline)
    return present.find(({ userId }) => userId === leader) ?? present[0]
  }
  const leads = (userId: string) => userId === hostId || userId === leaderSeat()?.userId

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
    waiting = waiting.filter((s) => s.userId !== userId)
    if (seatOf(leader ?? '') === NOBODY) leader = userId
    return { ok: true }
  }

  /** Todos recebem a partida largada antes da próxima, e assim cada um pode revê-la. */
  const giveUp = (userId: string) => {
    if (!match || !hasPlays(match.journal)) return
    const move: Move = { player: seatOf(userId), command: { type: 'give-up' } }
    if (match.send(move).ok) setup.onChange()
  }

  const start = (userId: string): Reply<TableRejection> => {
    if (!leads(userId)) return refuse('host-only')
    // Quem acabou de sair pode só ter recarregado a página: na partida, só o bot confirma a ausência.
    const stays = (s: Seat) => (match ? !bots.has(s.userId) : isOnline(s))
    const ready = [...seats.filter(stays), ...waiting.filter(isOnline)]
    const next = ready.slice(0, MAX_PLAYERS)
    if (!match && next.length < MIN_PLAYERS) return refuse('too-few-players')
    giveUp(userId)
    leader = leaderSeat()?.userId ?? null
    waiting = [...seats, ...waiting].filter((s) => !next.includes(s))
    bots.clear()
    if (next.length < MIN_PLAYERS) {
      // Sobrou uma pessoa só: a mesa volta a esperar gente, com o mesmo link.
      seats = next
      match = null
      return { ok: true }
    }
    seats = shuffle(next, setup.random)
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
    seats.map(({ userId, name }) => ({
      name,
      online: online.has(userId),
      bot: bots.has(userId),
    }))

  const leadershipFor = (userId: string): Leadership => ({
    leads: leads(userId),
    leader: leaderSeat()?.name ?? '',
  })

  const isBotTurn = (): boolean => {
    if (match?.moment.state.status !== 'playing' || !seats.some(isOnline)) return false
    return bots.has(seats[match.moment.state.current]?.userId ?? '')
  }

  return {
    get seats() {
      return seats
    },
    get started() {
      return match !== null
    },
    online,
    get waiting() {
      return waiting
    },
    get leaderId() {
      return leader
    },
    bots,
    get botTurn() {
      return isBotTurn()
    },
    get journal() {
      return match?.journal ?? null
    },
    connect: (userId) => {
      online.add(userId)
      bots.delete(userId)
      setup.onChange()
    },
    disconnect: (userId) => {
      online.delete(userId)
      setup.onChange()
    },
    handOver: (userId) => {
      if (!match || online.has(userId) || seatOf(userId) === NOBODY) return
      bots.add(userId)
      setup.onChange()
    },
    playBot: () => {
      if (!match || !isBotTurn()) return
      const { state } = match.moment
      const player = state.current
      const command = botCommand(seenFrom(player, state, match.journal).state)
      if (match.send({ player, command }).ok) setup.onChange()
    },
    receive: (userId, message) => {
      const reply = answer(userId, message)
      if (reply.ok) setup.onChange()
      return reply
    },
    updateFor: (userId) => {
      const seat = seatOf(userId)
      const common = { couch: isCouch(), players: players(), ...leadershipFor(userId) }
      if (!match) return { stage: 'lobby', seat, ...common }
      if (seat === NOBODY && userId !== hostId)
        return { stage: 'closed', waiting: waiting.some((s) => s.userId === userId) }
      const { state } = match.moment
      return {
        stage: 'playing',
        ...common,
        match: seenFrom(seat, state, match.journal),
        ...(state.status === 'playing' ? {} : { journal: match.journal }),
      }
    },
  }
}
