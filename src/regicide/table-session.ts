import type { Random } from '../cards'
import { inspectMatch } from '../inspection'
import type { Journal, Reply } from '../journal'
import type { PastMatch } from '../match-archive'
import type { Connection, Connections } from '../net/connection'
import type {
  GuestStatus,
  HostedRoom,
  joinTableRoom,
  openTableRoom,
} from '../net/table-room'
import { savedMatches } from '../saved-match'
import { type Absences, coverAbsences } from './absences'
import { type Command, type GameEvent, rulesFor } from './engine'
import { isRevealed } from './revealed'
import {
  createTable,
  type Seat,
  type Table,
  type TableRejection,
  type TableRequest,
  type TableUpdate,
} from './table'

const TABLE_KEY = 'regicide:table'
const MATCH_KEY = 'regicide:table-match'
/** Quem não recebe o aviso de que a mesa acabou não pode prender quem a encerra. */
const FAREWELL_MS = 1_000

/**
 * O que dizer a quem está na mesa ou tenta chegar a ela. `other-tab`: outra aba deste navegador já a
 * conduz. `failed`: a sala não abriu, e dá para tentar de novo. `guest-blocked`: alguém tentou entrar e
 * não conseguiu se conectar a este aparelho.
 */
export type SessionStatus =
  GuestStatus | 'other-tab' | 'failed' | 'invalid-link' | 'guest-blocked'

/** Igual para quem conduz a mesa e para os convidados: pede e recebe atualizações. */
export interface TableSession {
  request(message: TableRequest | Command): Promise<Reply<TableRejection | 'no-answer'>>
  /** Vale a qualquer momento, inclusive enquanto a sala ainda abre. */
  leave(): void
}

export interface HostedSession extends TableSession {
  /** Encerra a mesa para todos: o link dela deixa de valer. Termina com a sala fechada. */
  close(): Promise<void>
}

export interface SessionHandlers {
  onUpdate(update: TableUpdate): void
  onStatus(status: SessionStatus): void
  /** A ligação de cada jogador com quem conduz a mesa, medida de novo a cada poucos segundos. */
  onConnections(connections: Connections): void
}

export interface HostedHandlers extends SessionHandlers {
  /** A sala abriu, e já dá para chamar gente. */
  onOpen(roomId: string): void
}

/** O que a sessão usa do navegador e da rede. */
export interface TablesSetup {
  readonly openRoom: typeof openTableRoom
  readonly joinRoom: typeof joinTableRoom
  readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  readonly isOnline: () => boolean
  readonly whenOnline: () => Promise<void>
  /** Reserva a mesa para esta aba e devolve como soltá-la, ou `null` se outra aba já a tem. */
  readonly reserve: (key: string) => Promise<(() => Promise<void>) | null>
  readonly freshRandom: () => Random
  readonly keepMatch: (match: Omit<PastMatch, 'playedAt'>) => Promise<void>
}

export interface Tables {
  /** Se há uma mesa guardada, que continua ao ser conduzida de novo. */
  hasSaved(): boolean
  /** Esquece a mesa guardada. Com ela aberta, use `close`. */
  forget(): void
  /**
   * Conduz a mesa neste navegador: continua a guardada ou abre outra com `name` sentado. Sem nome,
   * quem conduz não joga: a tela dele mostra a mesa a todos.
   */
  host(name: string | null, handlers: HostedHandlers): HostedSession
  /** Entra na mesa de outra pessoa. */
  join(roomId: string, handlers: SessionHandlers): TableSession
}

interface SavedTable {
  readonly roomName: string
  /** Na ordem em que jogam, para que recarregar não troque ninguém de lugar. */
  readonly seats: readonly Seat[]
  readonly started: boolean
  readonly waiting?: readonly Seat[]
  readonly leaderId?: string | null
}

/** Chega a um convidado com a versão anterior do app como partida que começou sem ele. */
const ENDED: TableUpdate = { stage: 'closed', waiting: false, ended: true }

/** O diário veio de outro aparelho: o que não conta a partida que este jogador viu fica de fora. */
const withTrueJournal = (update: TableUpdate): TableUpdate => {
  if (update.stage !== 'playing' || isRevealed(update.journal, update.match))
    return update
  const { journal: _untrue, ...rest } = update
  return rest
}

const NO_ANSWER = { ok: false, reason: 'no-answer' } as const

/** As mesas de Regicide que este navegador conduz ou de que participa. */
export const createTables = ({
  openRoom,
  joinRoom,
  storage,
  isOnline,
  whenOnline,
  reserve,
  freshRandom,
  keepMatch,
}: TablesSetup): Tables => {
  /** A saída da mesa anterior, que ainda pode estar fechando a sala. */
  let leaving: Promise<void> = Promise.resolve()

  const load = (): SavedTable | null => {
    try {
      return JSON.parse(storage.getItem(TABLE_KEY) ?? 'null')
    } catch (error) {
      console.error('A mesa guardada não pôde ser lida', error)
      return null
    }
  }

  const save = (table: SavedTable) => {
    try {
      storage.setItem(TABLE_KEY, JSON.stringify(table))
    } catch (error) {
      console.error('Falha ao guardar a mesa', error)
    }
  }

  const forget = () => storage.removeItem(TABLE_KEY)

  /** Põe a partida da mesa entre as passadas, do lugar de quem joga neste navegador. */
  const keep = (update: TableUpdate, journal: Journal<GameEvent>) => {
    if (update.stage !== 'playing') return
    void keepMatch({
      game: 'regicide',
      players: update.players.map(({ name }) => name),
      seat: update.match.state.seat,
      journal,
    })
  }

  /** Espera a internet voltar, se faltar. */
  const connected = async (onStatus: SessionHandlers['onStatus']) => {
    if (isOnline()) return
    onStatus('offline')
    await whenOnline()
  }

  const matchesFor = (playerCount: number) => {
    const matches = savedMatches(MATCH_KEY, rulesFor(playerCount), storage)
    const inspected = <T>(match: T): T => {
      inspectMatch(match)
      return match
    }
    return {
      open: () => inspected(matches.open()),
      restart: () => inspected(matches.restart()),
    }
  }

  const host = (
    name: string | null,
    { onUpdate, onStatus, onConnections, onOpen }: HostedHandlers,
  ): HostedSession => {
    let left = false
    let release: (() => Promise<void>) | null = null
    let room: HostedRoom | null = null
    let table: Table | null = null
    let absences: Absences | null = null
    let guestBlocked = false
    const connections = new Map<string, Connection>()

    const tell = (status: SessionStatus) => {
      if (!left) onStatus(status)
    }

    /** Quem sai da sala por último ainda gera avisos, e eles não podem gravar uma mesa esquecida. */
    const dismiss = () => {
      table = null
      absences?.stop()
    }

    /** Fecha a sala e só então solta a reserva: outra aba abriria a mesma sala. */
    const shut = async () => {
      const [closing, reserved] = [room, release]
      room = null
      release = null
      try {
        await closing?.leave()
      } catch (error) {
        console.error('Falha ao fechar a sala', error)
      }
      await reserved?.()
    }

    const publish = () => {
      if (!table || !room) return
      const { seats, started, waiting, leaderId } = table
      save({ roomName, seats, started, waiting, leaderId })
      if (table.journal) keep(table.updateFor(room.hostId), table.journal)
      for (const userId of table.online) {
        const update = table.updateFor(userId)
        if (userId === room.hostId) onUpdate(update)
        else void room.send(userId, update)
      }
      absences?.follow()
    }

    let roomName = ''
    const open = async () => {
      await connected(tell)
      // Quem saiu não espera a própria saída.
      if (left) return
      await leaving
      if (left) return
      release = await reserve(TABLE_KEY)
      if (!release) return tell('other-tab')
      if (left) return

      const saved = load()
      roomName = saved?.roomName ?? crypto.randomUUID()
      /** Quem chega enquanto a mesa ainda não existe. */
      const early = new Set<string>()
      const opened = await openRoom(roomName, {
        onRequest: (userId, message) =>
          table?.receive(userId, message) ?? { ok: false, reason: 'not-started' },
        onConnect: (userId) => {
          if (guestBlocked) tell('live')
          guestBlocked = false
          if (table) table.connect(userId)
          else early.add(userId)
        },
        onDisconnect: (userId) =>
          table ? table.disconnect(userId) : early.delete(userId),
        onConnection: (userId, connection) => {
          const seat = table?.seats.find((each) => each.userId === userId)
          if (!seat || left) return
          connections.set(seat.name, connection)
          onConnections(connections)
          // Quem acaba de responder recebe as medidas de todos: uma mensagem por pessoa a cada batida.
          room?.sendConnections(userId, connections)
        },
        onUnreachable: () => tell(isOnline() ? 'unreachable' : 'offline'),
        onBlocked: () => {
          // Durante a partida o aviso cobriria a mesa de quem já joga.
          if (table?.started) return
          guestBlocked = true
          tell('guest-blocked')
        },
        onNetwork: (online) => tell(online ? 'live' : 'offline'),
      })
      room = opened
      if (left) return
      table = createTable({
        hostId: opened.hostId,
        random: freshRandom(),
        seats: saved?.seats ?? (name === null ? [] : [{ userId: opened.hostId, name }]),
        started: saved?.started ?? false,
        waiting: saved?.waiting ?? [],
        leaderId: saved?.leaderId ?? null,
        matchesFor,
        onChange: publish,
      })
      absences = coverAbsences(table)
      tell('live')
      publish()
      for (const userId of early) table.connect(userId)
      onOpen(opened.roomId)
    }

    const opening = open().catch(async (error) => {
      console.error('Falha ao abrir a mesa', error)
      dismiss()
      // Sem isso, tentar de novo encontraria a mesa reservada por esta mesma aba.
      await shut()
      tell('failed')
    })

    /** Avisa a todos que a mesa acabou, sem esperar por quem não recebe. */
    const sayFarewell = () => {
      const guests = [...(table?.online ?? [])].filter((id) => id !== room?.hostId)
      return Promise.race([
        Promise.all(guests.map((userId) => room?.send(userId, ENDED))),
        new Promise((resolve) => setTimeout(resolve, FAREWELL_MS)),
      ])
    }

    const quit = (farewell?: Promise<unknown>) => {
      if (left) return
      left = true
      dismiss()
      leaving = Promise.all([opening, farewell]).then(shut)
    }

    return {
      request: async (message) =>
        table && room ? table.receive(room.hostId, message) : NO_ANSWER,
      leave: () => quit(),
      close: async () => {
        quit(sayFarewell())
        forget()
        await leaving
      },
    }
  }

  const join = (
    roomId: string,
    { onUpdate, onStatus, onConnections }: SessionHandlers,
  ): TableSession => {
    let left = false
    let room: ReturnType<typeof joinRoom> | null = null

    const tell = (status: SessionStatus) => {
      if (!left) onStatus(status)
    }
    const leave = () => {
      left = true
      room?.leave()
      room = null
    }

    const open = async () => {
      await connected(tell)
      if (left) return
      tell('searching')
      room = joinRoom(roomId, {
        // Só chega aqui o que veio de quem conduz a mesa.
        onUpdate: (received) => {
          if (left) return
          const update = withTrueJournal(received as TableUpdate)
          if (update.stage === 'playing' && update.journal) keep(update, update.journal)
          onUpdate(update)
          // A sala fecha em seguida, e isso não é uma queda de quem a conduzia.
          if (update.stage === 'closed' && update.ended) leave()
        },
        onStatus: tell,
        onConnections: (connections) => {
          if (!left) onConnections(connections)
        },
      })
      // A resposta pode vir antes de a sala estar à mão, e dizer que a mesa acabou.
      if (left) leave()
    }

    open().catch((error) => {
      console.error('Falha ao entrar na mesa', error)
      tell('invalid-link')
    })

    return {
      request: async (message) => {
        if (!room) return NO_ANSWER
        try {
          return (await room.request(message)) as Reply<TableRejection>
        } catch (error) {
          console.error('O pedido ficou sem resposta', error)
          return NO_ANSWER
        }
      },
      leave,
    }
  }

  return { hasSaved: () => load() !== null, forget, host, join }
}
