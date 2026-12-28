import { describe, expect, it } from 'vitest'
import { seededRandom } from '../cards'
import { savedMatches } from '../saved-match'
import { type GameState, rulesFor } from './engine'
import { createTable, type TableUpdate } from './table'

const ANA = { userId: 'id-ana', name: 'Ana' }

/** Uma mesa conduzida pela Ana, guardada em memória para poder ser reaberta. */
const newTable = () => {
  const items = new Map<string, string>()
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
  const open = (seats: Parameters<typeof createTable>[0]['seats'], started: boolean) => {
    let changes = 0
    const table = createTable({
      seats,
      started,
      matchesFor: (count) => savedMatches('mesa', rulesFor(count), storage),
      onChange: () => changes++,
    })
    return { table, changes: () => changes }
  }
  return { ...open([ANA], false), open }
}

const enter = (table: ReturnType<typeof createTable>, ...names: string[]) => {
  for (const name of names) {
    table.connect(`id-${name.toLowerCase()}`)
    table.receive(`id-${name.toLowerCase()}`, { type: 'sit', name })
  }
}

const playing = (update: TableUpdate) => {
  if (update.stage !== 'playing') throw new Error(`fora da partida: ${update.stage}`)
  return update
}

describe('antes de começar', () => {
  it('senta quem chega e mostra todos a todos', () => {
    const { table } = newTable()
    table.connect('id-bia')
    expect(table.updateFor('id-bia')).toMatchObject({ stage: 'lobby', seat: -1 })
    expect(table.receive('id-bia', { type: 'sit', name: '  Bia   Lu ' })).toEqual({
      ok: true,
    })
    expect(table.updateFor('id-bia')).toEqual({
      stage: 'lobby',
      seat: 1,
      players: [
        { name: 'Ana', online: true },
        { name: 'Bia Lu', online: true },
      ],
    })
  })

  it.each([
    ['nome vazio', { type: 'sit', name: '  ' }, 'invalid-name'],
    ['nome longo', { type: 'sit', name: 'x'.repeat(21) }, 'invalid-name'],
    ['nome que não é texto', { type: 'sit', name: { length: 3 } }, 'invalid-name'],
    ['nome repetido', { type: 'sit', name: 'ANA' }, 'name-taken'],
    ['começar sem ser dono', { type: 'start' }, 'host-only'],
    ['jogar antes da hora', { type: 'yield' }, 'not-started'],
    ['mensagem vazia', null, 'not-started'],
    ['mensagem que é texto', 'start', 'not-started'],
  ])('recusa %s', (_case, message, reason) => {
    const { table, changes } = newTable()
    table.connect('id-bia')
    const before = changes()
    expect(table.receive('id-bia', message)).toEqual({ ok: false, reason })
    expect(changes()).toBe(before)
  })

  it('recusa o quinto jogador, mas usa o lugar de quem saiu', () => {
    const { table } = newTable()
    enter(table, 'Bia', 'Caio', 'Davi')
    table.connect('id-eva')
    const sit = { type: 'sit', name: 'Eva' }
    expect(table.receive('id-eva', sit)).toEqual({ ok: false, reason: 'table-full' })
    table.disconnect('id-caio')
    expect(table.receive('id-eva', sit)).toEqual({ ok: true })
    expect(table.seats.map((s) => s.name)).toEqual(['Ana', 'Bia', 'Davi', 'Eva'])
  })

  it('só começa com duas pessoas presentes, e sem quem saiu', () => {
    const { table } = newTable()
    const start = () => table.receive(ANA.userId, { type: 'start' })
    expect(start()).toEqual({ ok: false, reason: 'too-few-players' })
    enter(table, 'Bia', 'Caio')
    table.disconnect('id-bia')
    expect(start()).toEqual({ ok: true })
    expect(table.seats.map((s) => s.name)).toEqual(['Ana', 'Caio'])
  })
})

describe('durante a partida', () => {
  const started = () => {
    const made = newTable()
    enter(made.table, 'Bia', 'Caio')
    made.table.receive(ANA.userId, { type: 'start' })
    return made
  }
  const handOf = (update: TableUpdate) =>
    playing(update).match.state.hand.map((c) => c.id)

  it('entrega a cada um a própria mão', () => {
    const { table } = started()
    const hands = ['id-ana', 'id-bia', 'id-caio'].map((id) => handOf(table.updateFor(id)))
    expect(new Set(hands.flat()).size).toBe(18)
    expect(playing(table.updateFor('id-bia')).match.state.seat).toBe(1)
  })

  it('não mostra nada a quem chegou depois', () => {
    const { table } = started()
    table.connect('id-eva')
    expect(table.updateFor('id-eva')).toEqual({ stage: 'closed' })
    expect(table.receive('id-eva', { type: 'sit', name: 'Eva' })).toEqual({
      ok: false,
      reason: 'already-started',
    })
    expect(table.receive('id-eva', { type: 'yield' })).toEqual({
      ok: false,
      reason: 'not-seated',
    })
  })

  it('devolve o lugar e a mão a quem caiu e voltou', () => {
    const { table } = started()
    const before = handOf(table.updateFor('id-bia'))
    table.disconnect('id-bia')
    expect(playing(table.updateFor('id-ana')).players[1]).toEqual({
      name: 'Bia',
      online: false,
    })
    table.connect('id-bia')
    expect(handOf(table.updateFor('id-bia'))).toEqual(before)
  })

  it('continua igual quando quem conduz recarrega', () => {
    const { table, open } = started()
    table.receive(ANA.userId, { type: 'yield' })
    const { table: reopened } = open([ANA, ...table.seats.slice(1)], table.started)
    for (const id of ['id-bia', 'id-caio']) reopened.connect(id)
    for (const { userId } of table.seats) {
      expect(reopened.updateFor(userId)).toEqual(table.updateFor(userId))
    }
  })

  it('recomeça com os mesmos jogadores, só a pedido de quem conduz', () => {
    const { table } = started()
    expect(table.receive('id-bia', { type: 'start' })).toEqual({
      ok: false,
      reason: 'host-only',
    })
    table.receive(ANA.userId, { type: 'yield' })
    expect(table.receive(ANA.userId, { type: 'start' })).toEqual({ ok: true })
    const update = playing(table.updateFor('id-bia'))
    expect(update.match.entries).toHaveLength(1)
    expect(update.players.map((p) => p.name)).toEqual(['Ana', 'Bia', 'Caio'])
  })
})

it('partidas inteiras chegam ao fim só com o que cada jogador recebe', () => {
  for (let seed = 0; seed < 30; seed++) {
    const { table } = newTable()
    enter(table, 'Bia', 'Caio', 'Davi')
    table.receive(ANA.userId, { type: 'start' })
    const roll = seededRandom(seed)
    const stateFor = (userId: string) => playing(table.updateFor(userId)).match.state
    let status: GameState['status'] = 'playing'
    while (status === 'playing') {
      const { current } = stateFor(ANA.userId)
      const userId = table.seats[current]?.userId ?? ''
      const cardIds = stateFor(userId).hand.map((c) => c.id)
      const options = [
        ...cardIds.map((id) => ({ type: 'play', cardIds: [id] })),
        { type: 'discard', cardIds },
        { type: 'yield' },
        ...table.seats.map((_, player) => ({ type: 'choose-next', player })),
      ]
      const from = Math.floor(roll() * options.length)
      const accepted = [...options.slice(from), ...options.slice(0, from)].some(
        (message) => table.receive(userId, message).ok,
      )
      if (!accepted) throw new Error('nenhum pedido foi aceito')
      status = stateFor(ANA.userId).status
    }
  }
})
