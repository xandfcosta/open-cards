import { type Journal, replay } from '../journal'
import { type Foe, type MatchSummary, sum } from '../match-summary'
import { faceOf } from './art'
import { attackOf, evolve, type GameEvent, type GameState, SETUP } from './engine'
import { cardView } from './view'

export const NOBLES = 12

/** Quantos nobres já caíram. Enquanto a partida dura, um deles ainda está de pé. */
export const fallenNobles = ({ status, castle }: GameState): number =>
  status === 'won' ? NOBLES : NOBLES - castle.length - 1

const cardsHeld = ({ players }: GameState): number =>
  sum(players.map(({ hand }) => hand.length))

const countOf = (events: readonly GameEvent[], type: GameEvent['type']): number =>
  events.filter((event) => event.type === type).length

const endOf = (state: GameState, events: readonly GameEvent[]): string => {
  const loss = events.find((event) => event.type === 'game-lost')
  if (loss)
    return loss.reason === 'cannot-act'
      ? 'Acabaram as cartas para jogar.'
      : `Faltaram cartas para cobrir um ataque de ${attackOf(state.enemy)}.`
  const held = cardsHeld(state)
  const left = held === 1 ? '1 carta' : `${held} cartas`
  return state.status === 'won'
    ? `O castelo caiu com ${left} na mão.`
    : `Parou com ${left}.`
}

const castleOf = (events: readonly GameEvent[], fallen: number): Foe[] => {
  const start = events.find((event) => event.type === 'game-started')
  return (start?.castle ?? []).map((card, index) => ({
    ...faceOf(cardView(card)),
    fallen: index < fallen,
  }))
}

/** A mesma conta para todos da mesa, seja qual for o lugar: só vale depois do fim. */
export const regicideSummary = (journal: Journal<GameEvent>): MatchSummary => {
  const moments = replay({ evolve }, journal)
  const end = moments.at(-1)?.state
  if (!end) throw new Error('O diário está vazio')
  const playerCount = end.players.length
  const events = journal.entries.flat()
  const fallen = fallenNobles(end)
  // No Regicide a vida é a mão: quem não tem cartas não cobre o ataque.
  const full = (SETUP[playerCount]?.handSize ?? 1) * playerCount
  const exact = events.filter((event) => event.type === 'enemy-defeated' && event.exact)
  const dealt = events.map((event) => (event.type === 'enemy-damaged' ? event.damage : 0))
  const suffered = events.map((e) => (e.type === 'damage-suffered' ? e.attack : 0))
  const plays = { name: 'Jogadas', value: String(moments.length - 1) }
  const team =
    playerCount > 1
      ? { name: 'Jogadores', value: String(playerCount) }
      : { name: 'Coringas usados', value: String(countOf(events, 'jester-flipped')) }
  return {
    facts: [
      { name: 'Nobres derrotados', value: `${fallen} de ${NOBLES}` },
      plays,
      team,
      { name: 'Dano causado', value: String(sum(dealt)) },
      { name: 'Ataque sofrido', value: String(sum(suffered)) },
      { name: 'Golpes exatos', value: String(exact.length) },
    ],
    curve: moments.map(({ state }) => cardsHeld(state) / full),
    curveName: playerCount > 1 ? 'Cartas nas mãos' : 'Cartas na mão',
    curveTop: String(full),
    curveEnd: endOf(end, events),
    // Os nobres que ainda vêm são segredo até o fim.
    foes: end.status === 'playing' ? [] : castleOf(events, fallen),
  }
}
