import { describe, expect, it, vi } from 'vitest'
import { type Random, seededRandom } from '../cards'
import { type Journal, startMatch } from '../journal'
import type { PastMatch } from '../match-archive'
import * as regicide from '../regicide/engine'
import { isRevealed } from '../regicide/revealed'
import { seenFrom } from '../regicide/seat'
import * as scoundrel from '../scoundrel/engine'
import { toView } from '../scoundrel/view'
import { openPast } from './open-past'
import { recentRows, recordOf, whenText } from './view'

const NAMES = ['Ana', 'Bia', 'Caio']

const dungeon = (seed: number, plays = Number.POSITIVE_INFINITY) => {
  const match = startMatch(scoundrel.rules, `s${seed}`, seededRandom(seed))
  const views = [toView(match.moment, match.journal)]
  for (let n = 0; n < plays && match.moment.state.status === 'playing'; n++) {
    const [card] = scoundrel.cardsInRoom(match.moment.state)
    const avoided = n % 5 === 0 && match.send({ type: 'avoid' }).ok
    if (!avoided) match.send({ type: 'take', cardId: card?.id ?? '' })
    views.push(toView(match.moment, match.journal))
  }
  return { journal: match.journal, views }
}

const castle = (seed: number, count: number, plays = Number.POSITIVE_INFINITY) => {
  const match = startMatch(regicide.rulesFor(count), `r${seed}`, seededRandom(seed))
  const roll: Random = seededRandom(seed + 1000)
  for (let n = 0; n < plays && match.moment.state.status === 'playing'; n++) {
    const { players, current } = match.moment.state
    const ids = players[current]?.hand.map(({ id }) => id) ?? []
    const options: regicide.Command[] = [
      ...ids.map((id) => ({ type: 'play' as const, cardIds: [id] })),
      { type: 'discard', cardIds: ids },
      { type: 'flip-jester' },
      { type: 'yield' },
      ...players.map((_, player) => ({ type: 'choose-next' as const, player })),
    ]
    const from = Math.floor(roll() * options.length)
    const sent = [...options.slice(from), ...options.slice(0, from)].some(
      (command) => match.send({ player: current, command }).ok,
    )
    if (!sent) throw new Error('nenhuma jogada foi aceita')
  }
  return match.journal
}

const past = (
  game: string,
  journal: Journal<unknown>,
  players: readonly string[] = [],
  seat = 0,
): PastMatch => ({ game, journal, players, seat, playedAt: 0 })

describe('partida revista', () => {
  it('mostra no Scoundrel as mesmas mesas que a partida teve', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { journal, views } = dungeon(seed)
      const game = openPast(past('scoundrel', journal))
      expect(views.map((_, step) => game.viewAt(step, 0))).toEqual(views)
      expect(game.plays).toHaveLength(views.length)
      expect(game.summary.curve).toHaveLength(views.length)
      expect(game.summary.curve.every((value) => value >= 0 && value <= 1)).toBe(true)
    }
  })

  it('refaz partidas inteiras do Regicide, com um texto para cada jogada', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const names of [[], NAMES]) {
        const journal = castle(seed, Math.max(1, names.length))
        const game = openPast(past('regicide', journal, names, names.length ? 1 : 0))
        expect(game.plays.every(({ text }) => text !== '')).toBe(true)
        expect(game.summary.curve.every((value) => value >= 0 && value <= 1)).toBe(true)
        for (const step of game.plays.keys())
          expect(JSON.stringify(game.viewAt(step, 0))).not.toContain('null')
      }
    }
  })

  it('só mostra a mão dos outros depois do fim', () => {
    const middle = castle(3, 3, 4)
    const running = openPast(past('regicide', middle, NAMES, 1))
    expect(running.hands).toEqual([])
    expect(running.viewAt(2, 0)).toEqual(running.viewAt(2, 1))
    const over = openPast(past('regicide', castle(3, 3), NAMES, 1))
    expect(over.hands.map(({ name }) => name)).toEqual([
      'Mão de Ana',
      'Sua mão',
      'Mão de Caio',
    ])
    expect(over.viewAt(0, 0)).toMatchObject({ seat: 0 })
    expect(over.viewAt(0, 0)).not.toEqual(over.viewAt(0, 1))
  })

  it('conta com quem se jogou', () => {
    const journal = castle(1, 3)
    expect(openPast(past('regicide', journal, NAMES, 1)).company).toBe('Com Ana e Caio')
    expect(openPast(past('regicide', castle(1, 1))).company).toBe('Sozinho')
  })
})

describe('diário recebido de quem conduz a mesa', () => {
  const journal = castle(2, 3)
  const received = (whole: Journal<regicide.GameEvent>) => {
    const match = startMatch(regicide.rulesFor(3), whole.id, seededRandom(2))
    const end = whole.entries
      .flat()
      .reduce(
        (state: regicide.GameState | null, event) =>
          regicide.rulesFor(3).evolve(state, event),
        null,
      )
    return seenFrom(1, end ?? match.moment.state, whole)
  }

  it('vale se contar a partida que o jogador viu', () => {
    expect(isRevealed(journal, received(journal))).toBe(true)
  })

  it.each([
    ['nada', undefined],
    ['outra coisa', { id: journal.id, entries: 'x' }],
    ['outra partida', castle(5, 3)],
    ['uma partida sem fim', { ...journal, entries: journal.entries.slice(0, 3) }],
    ['outro identificador', { ...journal, id: 'x' }],
  ])('é recusado se for %s', (_case, wrong) => {
    expect(isRevealed(wrong, received(journal))).toBe(false)
  })
})

describe('ficha e histórico de um jogo', () => {
  it('deixa de fora só a partida que não pode ser lida', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const good = past('scoundrel', dungeon(1).journal)
    const broken = past('scoundrel', { id: 'x', entries: [[]] })
    expect(recordOf('scoundrel', [broken, good], new Date()).rows).toHaveLength(1)
    expect(logged).toHaveBeenCalledTimes(1)
    logged.mockRestore()
  })

  it('conta só as partidas do jogo, e a melhor entre as que terminaram', () => {
    const ended = [1, 2, 3].map((seed) => past('scoundrel', dungeon(seed).journal))
    const running = past('scoundrel', dungeon(4, 3).journal)
    const other = past('regicide', castle(1, 1))
    const { facts, rows } = recordOf('scoundrel', [running, ...ended, other], new Date())
    const best = Math.max(...ended.map((match) => openPast(match).score))
    expect(rows).toHaveLength(4)
    expect(rows[0]).toMatchObject({ result: 'Sem fim', note: '3 jogadas' })
    expect(facts).toMatchObject([
      { name: 'Partidas', value: '4' },
      { name: 'Vitórias' },
      { name: 'Melhor', value: `${best} pontos`.replace('-', '−') },
    ])
  })

  it('diz quem desistiu, e conta como partida perdida', () => {
    const solo = startMatch(scoundrel.rules, 's', seededRandom(1))
    solo.send({ type: 'avoid' })
    solo.send({ type: 'give-up' })
    const left = openPast(past('scoundrel', solo.journal))
    expect(left).toMatchObject({ status: 'lost', result: 'Você desistiu' })
    expect(left.plays.at(-1)).toMatchObject({
      label: 'Desistiu',
      text: 'Você desistiu da partida.',
    })
    const shared = startMatch(regicide.rulesFor(3), 'r', seededRandom(1))
    shared.send({ player: 1, command: { type: 'give-up' } })
    const table = openPast(past('regicide', shared.journal, NAMES, 0))
    expect(table).toMatchObject({ status: 'lost', result: 'Vocês desistiram' })
    expect(table.plays.at(-1)?.text).toBe('Bia desistiu da partida.')
    expect(table.hands).toHaveLength(3)
  })

  it('mostra no hub só as últimas partidas, cada uma com o nome do jogo', () => {
    const matches = [
      past('regicide', castle(1, 1)),
      ...Array.from({ length: 8 }, (_, seed) => past('scoundrel', dungeon(seed).journal)),
    ]
    const rows = recentRows(matches, new Date())
    expect(rows).toHaveLength(6)
    expect(rows.slice(0, 2).map(({ game, note }) => [game, note])).toEqual([
      ['regicide', 'Regicide'],
      ['scoundrel', 'Scoundrel'],
    ])
  })

  it('sem partida, não inventa um resultado', () => {
    const { facts } = recordOf('regicide', [], new Date())
    expect(facts.map(({ value }) => value)).toEqual(['0', '0', 'Nenhuma ainda'])
  })

  it.each([
    [new Date(2026, 11, 28, 9, 5), 'Hoje, 9:05'],
    [new Date(2026, 11, 27, 23, 59), 'Ontem, 23:59'],
    [new Date(2026, 11, 3, 18, 20), '3 de dezembro, 18:20'],
    [new Date(2025, 11, 28, 18, 20), '28 de dezembro de 2025, 18:20'],
  ])('escreve a data de %s', (date, text) => {
    expect(whenText(date.getTime(), new Date(2026, 11, 28, 21, 0))).toBe(text)
  })
})
