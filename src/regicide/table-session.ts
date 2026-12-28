import { inspectMatch } from '../inspection'
import type { Reply } from '../journal'
import {
  type GuestStatus,
  type HostedRoom,
  joinTableRoom,
  openTableRoom,
} from '../net/table-room'
import { freshRandom, savedMatches } from '../saved-match'
import { type Command, rulesFor } from './engine'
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

/**
 * Reserva a mesa para esta aba, ou devolve `false` se outra já a conduz. Duas abas seriam
 * duas partidas diferentes na mesma sala. O navegador solta a reserva quando a aba fecha.
 */
export const claimTable = (): Promise<boolean> =>
  new Promise((resolve) => {
    void navigator.locks.request(TABLE_KEY, { ifAvailable: true }, (lock) => {
      resolve(lock !== null)
      return lock ? new Promise(() => {}) : undefined
    })
  })

/** Conduz a mesa neste navegador: continua a guardada ou abre outra com `name` sentado. */
export const hostTable = async (
  name: string,
  { onUpdate, onStatus }: SessionHandlers,
): Promise<TableSession & { readonly roomId: string }> => {
  const saved = loadTable()
  const roomName = saved?.roomName ?? crypto.randomUUID()
  let table: Table | null = null

  const room: HostedRoom = await openTableRoom(roomName, {
    onRequest: (userId, message) =>
      table?.receive(userId, message) ?? { ok: false, reason: 'not-started' },
    onConnect: (userId) => table?.connect(userId),
    onDisconnect: (userId) => table?.disconnect(userId),
    onUnreachable: () => onStatus('unreachable'),
  })
  const { hostId } = room

  const publish = () => {
    if (!table) return
    saveTable({ roomName, seats: table.seats, started: table.started })
    for (const userId of table.online) {
      const update = table.updateFor(userId)
      if (userId === hostId) onUpdate(update)
      else room.send(userId, update)
    }
  }

  const opened = createTable({
    hostId,
    random: freshRandom(),
    seats: saved?.seats ?? [{ userId: hostId, name }],
    started: saved?.started ?? false,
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
  onStatus('live')
  publish()
  return {
    roomId: room.roomId,
    request: async (message) => opened.receive(hostId, message),
    leave: room.leave,
  }
}

/** Entra na mesa de outra pessoa. Lança erro se o link for inválido. */
export const joinTable = (
  roomId: string,
  { onUpdate, onStatus }: SessionHandlers,
): TableSession => {
  const room = joinTableRoom(roomId, {
    // Só chega aqui o que veio de quem conduz a mesa.
    onUpdate: (update) => onUpdate(update as TableUpdate),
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
