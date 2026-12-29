import type { Table } from './table'

/** Recarregar a página ou atender o telefone cabe aqui: só depois a pessoa é dada como ausente. */
const GONE_MS = 15_000
/** O bot joga sem pressa, para todos verem o que ele fez. */
const BOT_PAUSE_MS = 2_500

type Watched = Pick<Table, 'seats' | 'started' | 'online' | 'bots' | 'botTurn'> &
  Pick<Table, 'handOver' | 'playBot'>

export interface Absences {
  /** Chame a cada mudança da mesa. */
  follow(): void
  stop(): void
}

/** Põe um bot no lugar de quem some no meio da partida. A mesa não tem relógio; ele fica aqui. */
export const coverAbsences = (table: Watched): Absences => {
  const missing = new Map<string, ReturnType<typeof setTimeout>>()
  let turn: ReturnType<typeof setTimeout> | undefined

  const forget = (userId: string) => {
    clearTimeout(missing.get(userId))
    missing.delete(userId)
  }

  return {
    follow: () => {
      for (const userId of missing.keys()) {
        const seated = table.seats.some((seat) => seat.userId === userId)
        if (!table.started || !seated || table.online.has(userId)) forget(userId)
      }
      for (const { userId } of table.started ? table.seats : []) {
        if (table.online.has(userId) || table.bots.has(userId) || missing.has(userId))
          continue
        const handOver = () => {
          missing.delete(userId)
          table.handOver(userId)
        }
        missing.set(userId, setTimeout(handOver, GONE_MS))
      }
      if (turn !== undefined || !table.botTurn) return
      turn = setTimeout(() => {
        turn = undefined
        table.playBot()
      }, BOT_PAUSE_MS)
    },
    stop: () => {
      for (const userId of missing.keys()) forget(userId)
      clearTimeout(turn)
    },
  }
}
