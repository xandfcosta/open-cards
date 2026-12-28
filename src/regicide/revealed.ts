import { type Journal, replay } from '../journal'
import { type GameEvent, rulesFor } from './engine'
import { type SeatMatch, seenFrom } from './seat'

/**
 * Confere o diário que chegou pela rede: ele precisa contar uma partida encerrada, e a mesma que
 * este jogador viu do lugar dele.
 */
export const isRevealed = (
  journal: unknown,
  seen: SeatMatch,
): journal is Journal<GameEvent> => {
  try {
    const whole = journal as Journal<GameEvent>
    const { seat, players } = seen.state
    const end = replay(rulesFor(players.length), whole).at(-1)?.state
    if (!end || end.status === 'playing' || whole.id !== seen.id) return false
    const { entries } = seenFrom(seat, end, whole)
    return JSON.stringify(entries) === JSON.stringify(seen.entries)
  } catch {
    return false
  }
}
