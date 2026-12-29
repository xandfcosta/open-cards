import { describe, expect, it } from 'vitest'
import { seededRandom } from '../cards'
import { startMatch } from '../journal'
import { type GameState, rulesFor } from './engine'
import { answerRequest, parseCommand } from './request'

const SEATS = ['ana', 'bia']
const newMatch = () => startMatch(rulesFor(2), 'partida', seededRandom(1))

describe('formato do pedido', () => {
  it.each([
    { type: 'play', cardIds: ['clubs-5'] },
    { type: 'discard', cardIds: [] },
    { type: 'choose-next', player: 1 },
    { type: 'yield' },
    { type: 'flip-jester' },
  ])('aceita $type', (command) => {
    expect(parseCommand(command)).toEqual(command)
  })

  it.each([
    [undefined],
    [null],
    ['yield'],
    [7],
    [[]],
    [{}],
    [{ type: 'toString' }],
    [{ type: ['yield'] }],
    [{ type: 'play' }],
    [{ type: 'play', cardIds: 'clubs-5' }],
    [{ type: 'play', cardIds: [null] }],
    [{ type: 'discard', cardIds: { length: 1 } }],
    [{ type: 'choose-next' }],
    [{ type: 'choose-next', player: '0' }],
    [{ type: 'choose-next', player: 'length' }],
    [{ type: 'choose-next', player: 0.5 }],
  ])('recusa %j', (message) => {
    expect(parseCommand(message)).toBeNull()
  })

  it('descarta campos que não são do comando', () => {
    expect(parseCommand({ type: 'yield', player: 1, extra: true })).toEqual({
      type: 'yield',
    })
  })
})

describe('resposta ao pedido', () => {
  it('joga pelo lugar de quem enviou', () => {
    const match = newMatch()
    expect(answerRequest(match, SEATS, 'ana', { type: 'yield' })).toEqual({ ok: true })
    expect(match.moment.events[0]).toEqual({ type: 'yielded', player: 0 })
  })

  it('não deixa um jogador se passar por outro', () => {
    const match = newMatch()
    const forged = { type: 'yield', player: 0, sender: 'ana' }
    expect(answerRequest(match, SEATS, 'bia', forged)).toEqual({
      ok: false,
      reason: 'not-your-turn',
    })
  })

  it.each([
    ['quem não está na mesa', 'caio', { type: 'yield' }, 'not-seated'],
    ['mensagem malformada', 'ana', { type: 'play' }, 'malformed'],
    ['carta alheia', 'ana', { type: 'play', cardIds: ['nenhuma'] }, 'card-not-in-hand'],
    ['fase errada', 'ana', { type: 'choose-next', player: 1 }, 'wrong-phase'],
  ])('diz o motivo e não altera a partida: %s', (_case, sender, message, reason) => {
    const match = newMatch()
    const { moment, journal } = match
    expect(answerRequest(match, SEATS, sender, message)).toEqual({ ok: false, reason })
    expect(match.moment).toBe(moment)
    expect(match.journal).toBe(journal)
  })

  it('pela rede ninguém desiste por todos, nem quem conduz a mesa', () => {
    const match = newMatch()
    for (const sender of SEATS)
      expect(answerRequest(match, SEATS, sender, { type: 'give-up' })).toEqual({
        ok: false,
        reason: 'malformed',
      })
    expect(match.moment.state.status).toBe('playing')
  })

  it('não trava ao escolher o próximo jogador com um lugar inexistente', () => {
    const match = startMatch(
      {
        ...rulesFor(2),
        start: (random) => {
          const { state, events } = rulesFor(2).start(random)
          const choosing: GameState = { ...state, phase: 'choose-next' }
          return { state: choosing, events }
        },
      },
      'partida',
      seededRandom(1),
    )
    const choose = (player: unknown) =>
      answerRequest(match, SEATS, 'ana', { type: 'choose-next', player })
    expect(choose('0')).toEqual({ ok: false, reason: 'malformed' })
    expect(choose(-1)).toEqual({ ok: false, reason: 'no-such-player' })
    expect(choose(2)).toEqual({ ok: false, reason: 'no-such-player' })
    expect(choose(1)).toEqual({ ok: true })
    expect(match.moment.state.current).toBe(1)
  })
})
