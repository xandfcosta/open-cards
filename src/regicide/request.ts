import type { Match, Reply } from '../journal'
import type { Command, GameEvent, GameState, Move, Rejection } from './engine'

/** `malformed`: a mensagem não é um comando. `not-seated`: quem enviou não está na mesa. */
export type RequestRejection = Rejection | 'malformed' | 'not-seated'

const isText = (value: unknown): value is string => typeof value === 'string'

/** O comando que a mensagem descreve, só com os campos esperados, ou `null`. */
export const parseCommand = (message: unknown): Command | null => {
  if (typeof message !== 'object' || message === null) return null
  const { type, cardIds, player } = message as Record<string, unknown>
  switch (type) {
    case 'play':
    case 'discard':
      return Array.isArray(cardIds) && cardIds.every(isText) ? { type, cardIds } : null
    case 'choose-next':
      return Number.isInteger(player) ? { type, player: player as number } : null
    case 'yield':
    case 'flip-jester':
      return { type }
    default:
      return null
  }
}

/**
 * Única entrada de um pedido vindo da rede. `sender` é a identidade que a conexão garante, e
 * `seats` traz a de cada lugar da mesa. O que a mensagem diz sobre quem a enviou é ignorado.
 */
export const answerRequest = (
  match: Match<GameState, Move, GameEvent, Rejection>,
  seats: readonly string[],
  sender: string,
  message: unknown,
): Reply<RequestRejection> => {
  const player = seats.indexOf(sender)
  if (player === -1) return { ok: false, reason: 'not-seated' }
  const command = parseCommand(message)
  if (!command) return { ok: false, reason: 'malformed' }
  return match.send({ player, command })
}
