import { describe, expect, it } from 'vitest'
import { seededRandom } from './cards'
import { type Journal, type Match, type Rules, replay, startMatch } from './journal'
import * as regicide from './regicide/engine'
import * as scoundrel from './scoundrel/engine'

/** Joga ao acaso até o fim e devolve a partida com todos os momentos vividos. */
const playOut = <S extends { status: string }, C, E>(
  rules: Rules<S, C, E>,
  seed: number,
  choices: (state: S) => C[],
) => {
  const match: Match<S, C, E> = startMatch(rules, 'partida', seed)
  const lived = [match.moment]
  const roll = seededRandom(seed + 1)
  while (match.moment.state.status === 'playing') {
    const options = choices(match.moment.state)
    const start = Math.floor(roll() * options.length)
    const sent = [...options.slice(start), ...options.slice(0, start)].some(match.send)
    if (!sent) throw new Error('nenhuma jogada foi aceita')
    lived.push(match.moment)
  }
  return { match, lived }
}

const scoundrelChoices = (state: scoundrel.GameState): scoundrel.Command[] => [
  { type: 'avoid' },
  ...scoundrel
    .cardsInRoom(state)
    .flatMap(({ id }) => [
      { type: 'take', cardId: id, fight: 'weapon' } as const,
      { type: 'take', cardId: id } as const,
    ]),
]

const regicideChoices = (state: regicide.GameState): regicide.Move[] => {
  const player = state.current
  const cardIds = (state.players[player]?.hand ?? []).map((c) => c.id)
  const commands: regicide.Command[] = [
    ...cardIds.map((id) => ({ type: 'play', cardIds: [id] }) as const),
    { type: 'yield' },
    { type: 'discard', cardIds },
    { type: 'flip-jester' },
    ...state.players.map((_, next) => ({ type: 'choose-next', player: next }) as const),
  ]
  return commands.map((command) => ({ player, command }))
}

const throughJson = <C>(journal: Journal<C>): Journal<C> =>
  JSON.parse(JSON.stringify(journal))

describe('diário da partida', () => {
  it('refaz cada momento do Scoundrel', () => {
    for (let seed = 0; seed < 50; seed++) {
      const { match, lived } = playOut(scoundrel.rules, seed, scoundrelChoices)
      expect(replay(scoundrel.rules, throughJson(match.journal))).toEqual(lived)
    }
  })

  it.each([1, 2, 3, 4])('refaz cada momento do Regicide com %i jogador(es)', (count) => {
    const rules = regicide.rulesFor(count)
    for (let seed = 0; seed < 50; seed++) {
      const { match, lived } = playOut(rules, seed, regicideChoices)
      expect(replay(rules, throughJson(match.journal))).toEqual(lived)
    }
  })

  it('não registra um comando recusado', () => {
    const match = startMatch(scoundrel.rules, 'partida', 1)
    const before = match.moment
    expect(match.send({ type: 'take', cardId: 'inexistente' })).toBe(false)
    expect(match.journal.commands).toEqual([])
    expect(match.moment).toBe(before)
  })

  it('acusa um diário que não cabe nas regras', () => {
    const journal: Journal<scoundrel.Command> = {
      id: 'partida',
      seed: 1,
      commands: [{ type: 'avoid' }, { type: 'avoid' }],
    }
    expect(() => replay(scoundrel.rules, journal)).toThrow('comando 2')
  })
})
