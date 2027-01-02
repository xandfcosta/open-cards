import { describe, expect, it } from 'vitest'
import { type Card, card, seededRandom } from '../cards'
import { startMatch } from '../journal'
import { NO_SUMMARY } from '../match-summary'
import {
  applyCommand,
  type Command,
  type GameEvent,
  type GameState,
  newGame,
  rules,
} from './engine'
import { DISCARD_TOP, toView } from './view'

const C = (value: number) => card('clubs', value)
const D = (value: number) => card('diamonds', value)
const H = (value: number) => card('hearts', value)

const table = (changes: Partial<GameState>): GameState => ({
  ...newGame(seededRandom(1)),
  ...changes,
})

const viewOf = (
  state: GameState,
  events: readonly GameEvent[] = [],
  entries = [events],
) => toView({ state, events }, { id: 'partida', entries })

const choicesOf = (state: GameState, c: Card) =>
  viewOf(state).room.find((slot) => slot.card.id === c.id)?.choices ?? []

const play = (state: GameState, command: Command) => {
  const result = applyCommand(state, command)
  if (!result.ok) throw new Error(`comando recusado: ${result.reason}`)
  const start = rules.start(seededRandom(1)).events
  return viewOf(result.state, result.events, [start, result.events])
}

describe('o que cada escolha promete', () => {
  it('mostra o dano inteiro, mas só anda na barra a vida que existe', () => {
    const state = table({ health: 5, room: [C(13), null, null, null] })

    expect(choicesOf(state, C(13))).toMatchObject([
      { fight: 'barehanded', shortEffect: '−13', change: -5, drop: 'health' },
    ])
  })

  it('oferece a arma primeiro, e ela vai para onde a carta deve ser arrastada', () => {
    const state = table({
      weapon: { card: D(7), slain: [] },
      room: [C(5), null, null, null],
    })

    expect(choicesOf(state, C(5))).toMatchObject([
      { fight: 'weapon', shortEffect: '0', change: 0, drop: 'weapon' },
      { fight: 'barehanded', shortEffect: '−5', change: -5, drop: 'health' },
    ])
  })

  it('cura só até a vida máxima', () => {
    const state = table({ health: 17, room: [H(9), null, null, null] })

    expect(choicesOf(state, H(9))).toMatchObject([{ shortEffect: '+3', change: 3 }])
  })

  it('manda para o descarte a segunda poção do turno', () => {
    const state = table({
      health: 10,
      room: [H(9), null, null, null],
      potionUsedThisTurn: true,
    })

    expect(choicesOf(state, H(9))).toMatchObject([
      { shortEffect: '', change: 0, drop: 'discard' },
    ])
  })

  it('promete exatamente o que o motor faz, em partidas inteiras', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const match = startMatch(rules, 'partida', seededRandom(seed))
      const pick = seededRandom(seed + 1000)
      while (match.moment.state.status === 'playing') {
        const view = toView(match.moment, match.journal)
        const options = view.room.flatMap(({ card: { id }, choices }) =>
          choices.map((choice) => ({ id, choice })),
        )
        const option = options[Math.floor(pick() * options.length)]
        if (!option) throw new Error('A sala não oferece nada para jogar')
        const { id, choice } = option
        match.send({ type: 'take', cardId: id, fight: choice.fight })
        expect(match.moment.state.health).toBe(view.health + choice.change)
      }
    }
  })
})

describe('o que se vê acontecer', () => {
  it('não revela a ordem do baralho ao começar', () => {
    const { moment, journal } = startMatch(rules, 'partida', seededRandom(3))
    const view = toView(moment, journal)
    const hidden = moment.state.dungeon.map(({ id }) => id)
    const sent = JSON.stringify(view)

    expect(view.moves.map(({ type }) => type)).toEqual(['room-dealt'])
    expect(hidden.filter((id) => sent.includes(`"${id}"`))).toEqual([])
  })

  it('numera a jogada, para a tela saber se perdeu alguma', () => {
    const match = startMatch(rules, 'partida', seededRandom(3))
    expect(toView(match.moment, match.journal)).toMatchObject({
      match: 'partida',
      step: 0,
    })
    match.send({ type: 'avoid' })
    expect(toView(match.moment, match.journal).step).toBe(1)
  })

  it('mostra só o topo do descarte, com a última carta por último', () => {
    const discard = [C(2), C(3), C(4), C(5), C(6)]
    const { discardCount, discardTop } = viewOf(table({ discard }))

    expect(discardCount).toBe(5)
    expect(discardTop).toHaveLength(DISCARD_TOP)
    expect(discardTop.at(-1)?.id).toBe(C(6).id)
  })
})

describe('o fim', () => {
  it('só quem acabou a partida tem a conta dela', () => {
    const state = table({ health: 3, room: [C(9), null, null, null], dungeon: [C(10)] })
    const { ending, status, summary } = play(state, { type: 'take', cardId: C(9).id })

    expect(viewOf(state).summary).toEqual(NO_SUMMARY)
    expect(summary.curveEnd).toBe('Ceifador de 9 deu o último golpe.')
    expect(status).toBe('lost')
    expect(ending).toEqual({
      title: 'Você morreu',
      text: 'Os monstros que restaram contam contra você.',
    })
  })
})
