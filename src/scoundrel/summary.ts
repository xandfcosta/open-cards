import { type Journal, replay } from '../journal'
import { type MatchSummary, sum } from '../match-summary'
import { figureOf } from './art'
import {
  buildDeck,
  type GameEvent,
  type GameState,
  kindOf,
  MAX_HEALTH,
  rules,
  scoreOf,
} from './engine'

const MONSTERS = buildDeck().filter((card) => kindOf(card) === 'monster').length

const endOf = ({ status, health }: GameState, events: readonly GameEvent[]): string => {
  if (events.some(({ type }) => type === 'game-abandoned'))
    return `Desistiu com ${health} de vida.`
  if (status === 'won') return `Saiu com ${health} de vida.`
  const killer = events.findLast((event) => event.type === 'monster-slain')
  return killer
    ? `${figureOf(killer.card).name} de ${killer.card.value} deu o último golpe.`
    : ''
}

export const pointsText = (state: GameState): string =>
  String(scoreOf(state)).replace('-', '−')

export const scoundrelSummary = (journal: Journal<GameEvent>): MatchSummary => {
  const moments = replay(rules, journal)
  const end = moments.at(-1)?.state
  if (!end) throw new Error('O diário está vazio')
  const events = journal.entries.flat()
  const fights = events.filter((event) => event.type === 'monster-slain')
  const healed = events.map((event) => (event.type === 'potion-drunk' ? event.healed : 0))
  const avoided = events.filter(({ type }) => type === 'room-avoided')
  return {
    facts: [
      { name: 'Pontos', value: pointsText(end) },
      { name: 'Monstros enfrentados', value: `${fights.length} de ${MONSTERS}` },
      { name: 'Dano sofrido', value: String(sum(fights.map(({ damage }) => damage))) },
      { name: 'Vida recuperada', value: String(sum(healed)) },
      { name: 'Salas evitadas', value: String(avoided.length) },
      { name: 'Jogadas', value: String(moments.length - 1) },
    ],
    curve: moments.map(({ state }) => state.health / MAX_HEALTH),
    curveName: 'Vida',
    curveTop: String(MAX_HEALTH),
    curveEnd: endOf(end, events),
    foes: [],
  }
}
