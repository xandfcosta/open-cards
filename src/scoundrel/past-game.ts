import type { Card } from '../cards'
import type { CardFace } from '../components/card-mat'
import { type Journal, replay } from '../journal'
import type { PastGame, PastPlay } from '../past/past-game'
import { BACK, figureOf, lightOf, nameOf } from './art'
import { cardsInRoom, type GameEvent, type GameState, rules, scoreOf } from './engine'
import { pointsText, scoundrelSummary } from './summary'
import { type GameView, toView } from './view'

const RESULT: Readonly<Record<GameState['status'], string>> = {
  won: 'Você saiu vivo',
  lost: 'Você morreu',
  playing: 'Sem fim',
}

const HEADLINE: Readonly<Record<GameState['status'], string>> = {
  won: 'Masmorra vencida',
  lost: 'A masmorra venceu',
  playing: 'Sem fim',
}

const faceOf = (card: Card): CardFace => ({
  suit: card.suit,
  rank: String(card.value),
  art: figureOf(card).art,
  back: BACK,
  light: lightOf(card),
  name: nameOf(card),
})

const cardsFaced = (events: readonly GameEvent[]): Card[] =>
  events.flatMap((event) => ('card' in event ? [event.card] : []))

const gaveUp = (events: readonly GameEvent[] = []): boolean =>
  events.some(({ type }) => type === 'game-abandoned')

const labelOf = (events: readonly GameEvent[]): string => {
  if (gaveUp(events)) return 'Desistiu'
  return events.some(({ type }) => type === 'room-avoided') ? 'Evitou' : 'Início'
}

const detailOf = (state: GameState): string =>
  state.status === 'playing'
    ? `Parou com ${state.health} de vida`
    : `${pointsText(state)} pontos`

export const pastScoundrel = (journal: Journal<GameEvent>): PastGame => {
  const moments = replay(rules, journal)
  const viewAt = (step: number): GameView => {
    const moment = moments[step]
    if (!moment) throw new Error(`A partida não tem a jogada ${step}`)
    return toView(moment, { ...journal, entries: journal.entries.slice(0, step + 1) })
  }
  const last = viewAt(moments.length - 1)
  const texts = new Map(last.history.map(({ step, text }) => [step, text]))
  const end = moments.at(-1)?.state
  const cover = journal.entries.flatMap(cardsFaced).at(-1) ?? (end && cardsInRoom(end)[0])
  if (!end || !cover) throw new Error('A partida não tem cartas')
  return {
    status: end.status,
    result: gaveUp(journal.entries.at(-1)) ? 'Você desistiu' : RESULT[end.status],
    detail: detailOf(end),
    headline: HEADLINE[end.status],
    score: scoreOf(end),
    company: '',
    cover: faceOf(cover),
    summary: scoundrelSummary(journal),
    plays: journal.entries.map(
      (events, step): PastPlay => ({
        cards: cardsFaced(events).map(faceOf),
        label: labelOf(events),
        text: texts.get(step) ?? 'O começo da partida.',
      }),
    ),
    hands: [],
    viewAt,
    playersAt: () => [],
  }
}
