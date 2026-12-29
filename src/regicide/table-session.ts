import { inspectMatch } from '../inspection'
import type { Journal, Reply } from '../journal'
import { keepMatch } from '../match-archive'
import { unlessOffline } from '../net/host-room'
import {
  type GuestStatus,
  type HostedRoom,
  joinTableRoom,
  openTableRoom,
} from '../net/table-room'
import { freshRandom, savedMatches } from '../saved-match'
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

/** Igual para quem conduz a mesa e para os convidados: pede e recebe atualizações. */
export interface TableSession {
  request(message: TableRequest | Command): Promise<Reply<TableRejection | 'no-answer'>>
  leave(): void
}

export interface SessionHandlers {
  onUpdate(update: TableUpdate): void
  onStatus(status: GuestStatus): void
}

interface SavedTable {
  readonly roomName: string
  /** Na ordem em que jogam, para que recarregar não troque ninguém de lugar. */
  readonly seats: readonly Seat[]
  readonly started: boolean
  readonly waiting?: readonly Seat[]
  readonly leaderId?: string | null
}

export const loadTable = (): SavedTable | null => {
  try {
    return JSON.parse(localStorage.getItem(TABLE_KEY) ?? 'null')
  } catch (error) {
    console.error('A mesa guardada não pôde ser lida', error)
    return null
  }
}

const saveTable = (table: SavedTable) => {
  try {
    localStorage.setItem(TABLE_KEY, JSON.stringify(table))
  } catch (error) {
    console.error('Falha ao guardar a mesa', error)
  }
}

/** Esquece a mesa: o link dela deixa de valer. */
export const forgetTable = (): void => localStorage.removeItem(TABLE_KEY)

/** Solta a reserva da mesa, e termina quando outra pessoa pode pegá-la. */
let release = async (): Promise<void> => {}

/** A saída da mesa anterior, que ainda pode estar fechando a sala. */
let leaving: Promise<void> = Promise.resolve()

/**
 * Reserva a mesa para esta aba, ou devolve `false` se outra já a conduz. Duas abas seriam
 * duas partidas diferentes na mesma sala. A reserva acaba ao sair da mesa ou fechar a aba.
 */
export const claimTable = async (): Promise<boolean> => {
  await leaving
  return new Promise((resolve) => {
    const held = navigator.locks.request(TABLE_KEY, { ifAvailable: true }, (lock) => {
      resolve(lock !== null)
      if (!lock) return
      return new Promise<void>((free) => {
        release = async () => {
          free()
          await held
        }
      })
    })
  })
}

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

/**
 * Conduz a mesa neste navegador: continua a guardada ou abre outra com `name` sentado. Sem nome,
 * quem conduz não joga: a tela dele mostra a mesa a todos.
 */
export const hostTable = async (
  name: string | null,
  { onUpdate, onStatus }: SessionHandlers,
): Promise<TableSession & { readonly roomId: string }> => {
  const saved = loadTable()
  const roomName = saved?.roomName ?? crypto.randomUUID()
  let table: Table | null = null
  let absences: Absences | null = null

  const room: HostedRoom = await openTableRoom(roomName, {
    onRequest: (userId, message) =>
      table?.receive(userId, message) ?? { ok: false, reason: 'not-started' },
    onConnect: (userId) => table?.connect(userId),
    onDisconnect: (userId) => table?.disconnect(userId),
    onUnreachable: () => onStatus(unlessOffline('unreachable')),
    onNetwork: () => onStatus(unlessOffline('live')),
  })
  const { hostId } = room

  const publish = () => {
    if (!table) return
    const { seats, started, waiting, leaderId } = table
    saveTable({ roomName, seats, started, waiting, leaderId })
    if (table.journal) keep(table.updateFor(hostId), table.journal)
    for (const userId of table.online) {
      const update = table.updateFor(userId)
      if (userId === hostId) onUpdate(update)
      else room.send(userId, update)
    }
    absences?.follow()
  }

  const opened = createTable({
    hostId,
    random: freshRandom(),
    seats: saved?.seats ?? (name === null ? [] : [{ userId: hostId, name }]),
    started: saved?.started ?? false,
    waiting: saved?.waiting ?? [],
    leaderId: saved?.leaderId ?? null,
    matchesFor: (playerCount) => {
      const matches = savedMatches(MATCH_KEY, rulesFor(playerCount))
      const inspected = <T>(match: T): T => {
        inspectMatch(match)
        return match
      }
      return {
        open: () => inspected(matches.open()),
        restart: () => inspected(matches.restart()),
      }
    },
    onChange: publish,
  })
  table = opened
  absences = coverAbsences(opened)
  onStatus('live')
  publish()
  return {
    roomId: room.roomId,
    request: async (message) => opened.receive(hostId, message),
    leave: () => {
      // Quem sai da sala por último ainda gera avisos, e eles não podem gravar uma mesa esquecida.
      table = null
      absences?.stop()
      leaving = room
        .leave()
        .catch((error) => console.error('Falha ao fechar a sala', error))
        .then(release)
    },
  }
}

/** Entra na mesa de outra pessoa. Lança erro se o link for inválido. */
export const joinTable = (
  roomId: string,
  { onUpdate, onStatus }: SessionHandlers,
): TableSession => {
  const room = joinTableRoom(roomId, {
    // Só chega aqui o que veio de quem conduz a mesa.
    onUpdate: (received) => {
      const update = received as TableUpdate
      if (update.stage === 'playing' && isRevealed(update.journal, update.match))
        keep(update, update.journal)
      onUpdate(update)
    },
    onStatus,
  })
  return {
    request: async (message) => {
      try {
        return (await room.request(message)) as Reply<TableRejection>
      } catch (error) {
        console.error('O pedido ficou sem resposta', error)
        return { ok: false, reason: 'no-answer' }
      }
    },
    leave: room.leave,
  }
}
