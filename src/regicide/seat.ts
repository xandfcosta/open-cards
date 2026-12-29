import type { Card } from '../cards'
import type { Journal } from '../journal'
import type { Enemy, GameEvent, GameState, Phase, PlayingCard } from './engine'

/** O lugar de quem vê a mesa sem jogar: nenhuma mão é dele, e por isso não recebe nenhuma. */
export const NOBODY = -1

export interface SeatPlayer {
  readonly cardCount: number
  readonly yieldedLastTurn: boolean
}

/** A partida como um jogador a vê: a própria mão, o que está na mesa e quantidades. */
export interface SeatState {
  readonly seat: number
  readonly status: GameState['status']
  readonly phase: Phase
  readonly current: number
  readonly hand: readonly PlayingCard[]
  readonly players: readonly SeatPlayer[]
  readonly enemy: Enemy
  readonly table: readonly PlayingCard[]
  readonly castleCount: number
  readonly tavernCount: number
  readonly discardCount: number
  readonly soloJesters: number
}

interface SeatDraw {
  readonly player: number
  readonly count: number
  /** Só quem comprou sabe quais foram. */
  readonly cards?: readonly PlayingCard[]
}

/** Os eventos que revelam segredos; os outros são públicos e passam como estão. */
type SecretType = 'game-started' | 'cards-drawn' | 'tavern-healed'

export type SeatEvent =
  | Exclude<GameEvent, { type: SecretType }>
  | {
      readonly type: 'game-started'
      readonly hand: readonly PlayingCard[]
      readonly enemy: Card
    }
  | { readonly type: 'cards-drawn'; readonly draws: readonly SeatDraw[] }
  | { readonly type: 'tavern-healed'; readonly count: number }

/** Tudo o que pode ser enviado a um jogador. */
export interface SeatMatch {
  /** Muda a cada partida. Não diz nada sobre as cartas. */
  readonly id: string
  readonly state: SeatState
  readonly entries: readonly (readonly SeatEvent[])[]
}

const seatState = (state: GameState, seat: number): SeatState => ({
  seat,
  status: state.status,
  phase: state.phase,
  current: state.current,
  hand: state.players[seat]?.hand ?? [],
  players: state.players.map(({ hand, yieldedLastTurn }) => ({
    cardCount: hand.length,
    yieldedLastTurn,
  })),
  enemy: state.enemy,
  table: state.table,
  castleCount: state.castle.length,
  tavernCount: state.tavern.length,
  discardCount: state.discard.length,
  soloJesters: state.soloJesters,
})

const seatEvent = (event: GameEvent, seat: number): SeatEvent => {
  switch (event.type) {
    case 'game-started': {
      const [enemy] = event.castle
      if (!enemy) throw new Error('O castelo não pode começar vazio')
      return { type: 'game-started', hand: event.hands[seat] ?? [], enemy }
    }
    case 'cards-drawn':
      return {
        type: 'cards-drawn',
        draws: event.draws.map(({ player, cards }) =>
          player === seat
            ? { player, count: cards.length, cards }
            : { player, count: cards.length },
        ),
      }
    case 'tavern-healed':
      return { type: 'tavern-healed', count: event.cards.length }
    default:
      return event
  }
}

/** Única passagem da partida completa para um jogador: aqui os segredos ficam para trás. */
export const seenFrom = (
  seat: number,
  state: GameState,
  { id, entries }: Journal<GameEvent>,
): SeatMatch => ({
  id,
  state: seatState(state, seat),
  entries: entries.map((events) => events.map((event) => seatEvent(event, seat))),
})
