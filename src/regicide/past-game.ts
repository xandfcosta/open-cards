import { type Journal, replay } from '../journal'
import type { PastGame, PastPlay } from '../past/past-game'
import { faceOf } from './art'
import { type GameEvent, type GameState, rulesFor } from './engine'
import { NOBODY, seenFrom } from './seat'
import { fallenNobles, NOBLES, regicideSummary } from './summary'
import { matchPlayers } from './table-view'
import { cardView, toView } from './view'

const HEADLINE: Readonly<Record<GameState['status'], string>> = {
  won: 'Castelo tomado',
  lost: 'O castelo resistiu',
  playing: 'Sem fim',
}

const cardsPlayed = (events: readonly GameEvent[]) =>
  events.flatMap((event) => (event.type === 'cards-played' ? event.cards : []))

/** O começo da jogada diz o que ela foi; o resto é consequência. */
const labelOf = (events: readonly GameEvent[]): string => {
  for (const event of events) {
    switch (event.type) {
      case 'game-started':
        return 'Início'
      case 'damage-suffered':
        return `−${event.attack}`
      case 'yielded':
        return 'Passou'
      case 'jester-flipped':
        return 'Trocou'
      case 'game-abandoned':
        return 'Desistiu'
      case 'turn-started':
        return 'Escolheu'
    }
  }
  return 'Fim'
}

const resultOf = (
  status: GameState['status'],
  alone: boolean,
  lastPlay: readonly GameEvent[] = [],
): string => {
  if (lastPlay.some(({ type }) => type === 'game-abandoned'))
    return alone ? 'Você desistiu' : 'Vocês desistiram'
  if (status === 'won') return 'Castelo tomado'
  if (status === 'playing') return 'Sem fim'
  return alone ? 'Você caiu' : 'Vocês caíram'
}

/** Quem só assiste não tem a própria, então o nome sozinho já diz de quem é a mão. */
const handName = (name: string, index: number, seat: number): string => {
  if (seat === NOBODY) return name
  return index === seat ? 'Sua mão' : `Mão de ${name}`
}

/**
 * A partida vista do lugar `seat`. As mãos dos outros só aparecem depois do fim: antes, quem
 * conduz a mesa veria por aqui o que não pode saber.
 */
export const pastRegicide = (
  journal: Journal<GameEvent>,
  names: readonly string[],
  seat: number,
): PastGame => {
  const alone = names.length === 0
  const moments = replay(rulesFor(Math.max(1, names.length)), journal)
  const end = moments.at(-1)?.state
  if (!end) throw new Error('O diário está vazio')
  const seenAt = (step: number, from: number) => {
    const moment = moments[step]
    if (!moment) throw new Error(`A partida não tem a jogada ${step}`)
    return seenFrom(from, moment.state, {
      ...journal,
      entries: journal.entries.slice(0, step + 1),
    })
  }
  const watch = (step: number, from: number) => toView(seenAt(step, from), [], { names })
  const { history } = watch(moments.length - 1, seat)
  const texts = new Map(history.map(({ step, text }) => [step, text]))
  const hands =
    alone || end.status === 'playing'
      ? []
      : names.map((name, index) => ({
          seat: index,
          name: handName(name, index, seat),
        }))
  const others = names.filter((_, index) => index !== seat)
  return {
    status: end.status,
    result: resultOf(end.status, alone, journal.entries.at(-1)),
    detail: `${fallenNobles(end)} de ${NOBLES} nobres`,
    headline: HEADLINE[end.status],
    score: fallenNobles(end),
    company: alone
      ? 'Sozinho'
      : `Com ${new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(others)}`,
    cover: faceOf(cardView(end.enemy.card)),
    summary: regicideSummary(journal),
    plays: journal.entries.map(
      (events, step): PastPlay => ({
        cards: cardsPlayed(events).map((card) => faceOf(cardView(card))),
        label: labelOf(events),
        text: texts.get(step) || (step === 0 ? 'O começo da partida.' : ''),
      }),
    ),
    hands,
    viewAt: (step, wanted) => {
      const from = hands.some((hand) => hand.seat === wanted) ? wanted : seat
      return {
        ...watch(step, from),
        // Outra mão é outra mesa: a tela a redesenha em vez de animar a troca.
        match: `${journal.id}/${from}`,
        canSelect: false,
        canConfirm: false,
        canYield: false,
        canFlipJester: false,
        choosingNext: false,
      }
    },
    playersAt: (step) => {
      if (alone) return []
      const players = names.map((name) => ({ name, online: true, bot: false }))
      return matchPlayers(players, seenAt(step, seat).state)
    },
  }
}
