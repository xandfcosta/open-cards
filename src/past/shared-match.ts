import type { Journal } from '../journal'
import type { PastMatch } from '../match-archive'
import type { GameEvent as RegicideEvent } from '../regicide/engine'
import { NOBODY } from '../regicide/seat'
import { shortRegicide } from '../regicide/short-match'
import type { GameEvent as ScoundrelEvent } from '../scoundrel/engine'
import { shortScoundrel } from '../scoundrel/short-match'
import { openPast } from './open-past'

/** A partida recebida não entra no histórico, então não precisa de um id só dela. */
const RECEIVED = 'received'

/**
 * A partida em bytes, para ir numa imagem. Só vai o que aconteceu na mesa: nem nome, nem data, nem
 * de quem é o aparelho. Lança erro se ela não tiver acabado, porque o diário revela o baralho.
 */
export const packMatch = (match: PastMatch): Uint8Array => {
  if (openPast(match).status === 'playing')
    throw new Error('Só uma partida encerrada pode ser compartilhada')
  return match.game === 'scoundrel'
    ? shortScoundrel.pack((match.journal as Journal<ScoundrelEvent>).entries)
    : shortRegicide.pack((match.journal as Journal<RegicideEvent>).entries)
}

const received = (
  game: string,
  entries: Journal<unknown>['entries'],
  playerCount: number,
): PastMatch => ({
  game,
  players:
    playerCount > 1
      ? Array.from({ length: playerCount }, (_, seat) => `Jogador ${seat + 1}`)
      : [],
  // Quem recebeu não jogou: os textos falam de todos pelo nome.
  seat: playerCount > 1 ? NOBODY : 0,
  journal: { id: RECEIVED, entries },
  playedAt: 0,
})

const unpack = (bytes: Uint8Array): PastMatch | null => {
  const dungeon = shortScoundrel.unpack(bytes)
  if (dungeon) return received('scoundrel', dungeon, 1)
  const castle = shortRegicide.unpack(bytes)
  const start = castle?.[0]?.find((event) => event.type === 'game-started')
  return castle && start ? received('regicide', castle, start.hands.length) : null
}

/**
 * A partida que veio numa imagem, ou `null`. Qualquer um faz um código, então ela só vale se
 * acabou e se cada momento dela puder ser desenhado.
 */
export const unpackMatch = (bytes: Uint8Array): PastMatch | null => {
  const match = unpack(bytes)
  if (!match) return null
  try {
    const past = openPast(match)
    if (past.status === 'playing') return null
    for (const step of past.plays.keys()) {
      past.viewAt(step, 0)
      past.playersAt(step)
    }
    return match
  } catch {
    return null
  }
}
