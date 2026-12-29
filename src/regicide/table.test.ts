import { describe, expect, it } from 'vitest'
import { type Random, seededRandom } from '../cards'
import { startMatch } from '../journal'
import { savedMatches } from '../saved-match'
import { type GameState, rulesFor } from './engine'
import { isRevealed } from './revealed'
import { NOBODY } from './seat'
import { createTable, type Table, type TableUpdate } from './table'

const ANA = { userId: 'id-ana', name: 'Ana' }

/** Um sorteio que deixa todos na ordem em que chegaram. */
const inArrivalOrder: Random = () => 0.999

/** Uma mesa conduzida pela Ana, guardada em memória para poder ser reaberta. */
const newTable = (random = inArrivalOrder) => {
  const items = new Map<string, string>()
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
  const open = (
    seats: Parameters<typeof createTable>[0]['seats'],
    started: boolean,
    onChange: (table: Table) => void = () => {},
  ) => {
    let changes = 0
    const table: Table = createTable({
      hostId: ANA.userId,
      random,
      seats,
      started,
      matchesFor: (count) => savedMatches('mesa', rulesFor(count), storage),
      onChange: () => {
        changes++
        onChange(table)
      },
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
      couch: false,
      leads: false,
      leader: 'Ana',
      seat: 1,
      players: [
        { name: 'Ana', online: true, bot: false },
        { name: 'Bia Lu', online: true, bot: false },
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
  const started = (random?: Random) => {
    const made = newTable(random)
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
    expect(table.updateFor('id-eva')).toEqual({ stage: 'closed', waiting: false })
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
      bot: false,
    })
    table.connect('id-bia')
    expect(handOf(table.updateFor('id-bia'))).toEqual(before)
  })

  it('continua igual quando quem conduz recarrega', () => {
    const { table, open } = started()
    table.receive(ANA.userId, { type: 'yield' })
    const { table: reopened } = open(table.seats, table.started)
    for (const id of ['id-bia', 'id-caio']) reopened.connect(id)
    for (const { userId } of table.seats) {
      expect(reopened.updateFor(userId)).toEqual(table.updateFor(userId))
    }
  })

  it('qualquer um pode ser o primeiro, e não só quem conduz a mesa', () => {
    const firsts = Array.from({ length: 40 }, (_, seed) => {
      const { table } = started(seededRandom(seed))
      expect(table.seats.map((s) => s.name).sort()).toEqual(['Ana', 'Bia', 'Caio'])
      const { match } = playing(table.updateFor(ANA.userId))
      return table.seats[match.state.current]?.name
    })
    expect(new Set(firsts)).toEqual(new Set(['Ana', 'Bia', 'Caio']))
  })

  it('mostra a todos a mesma ordem, e cada um sabe o próprio lugar', () => {
    const { table } = started(seededRandom(3))
    const order = table.seats.map((s) => s.name)
    for (const [seat, { userId }] of table.seats.entries()) {
      const { players, match } = playing(table.updateFor(userId))
      expect(players.map((p) => p.name)).toEqual(order)
      expect(match.state.seat).toBe(seat)
    }
  })

  it('sorteia outra ordem em cada partida', () => {
    const { table } = started(seededRandom(1))
    const orders = Array.from({ length: 20 }, () => {
      table.receive(ANA.userId, { type: 'start' })
      return table.seats.map((s) => s.name).join()
    })
    expect(new Set(orders).size).toBeGreaterThan(1)
  })

  it('quem conduz continua a mesma pessoa fora do primeiro lugar, e depois de recarregar', () => {
    // Com este sorteio, a Ana fica por último.
    const { table, open } = started(() => 0)
    const [first] = table.seats
    expect(first?.userId).not.toBe(ANA.userId)
    const { table: reopened } = open(table.seats, table.started)
    for (const { userId } of table.seats) reopened.connect(userId)
    expect(reopened.updateFor(ANA.userId)).toEqual(table.updateFor(ANA.userId))
    const start = { type: 'start' }
    expect(reopened.receive(first?.userId ?? '', start)).toMatchObject({ ok: false })
    expect(reopened.receive(ANA.userId, start)).toEqual({ ok: true })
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
    const updateFor = (userId: string) => playing(table.updateFor(userId))
    const stateFor = (userId: string) => updateFor(userId).match.state
    let status: GameState['status'] = 'playing'
    while (status === 'playing') {
      // O diário completo tem as mãos e o baralho: só pode sair daqui depois do fim.
      for (const { userId } of table.seats)
        expect(updateFor(userId)).not.toHaveProperty('journal')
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
    for (const { userId } of table.seats) {
      const { journal, match } = updateFor(userId)
      const received = JSON.parse(JSON.stringify({ journal, match }))
      expect(received.journal).toEqual(table.journal)
      expect(isRevealed(received.journal, received.match)).toBe(true)
    }
  }
})

describe('desistir no meio', () => {
  it('entrega a cada um a partida largada inteira, e logo depois a nova', () => {
    const { table: first, open } = newTable()
    enter(first, 'Bia')
    first.receive(ANA.userId, { type: 'start' })
    const { hand } = playing(first.updateFor(ANA.userId)).match.state
    // Alguma carta da mão serve sozinha contra o primeiro inimigo.
    first.receive(ANA.userId, { type: 'play', cardIds: [hand[0]?.id] })

    const sent: TableUpdate[] = []
    const { table } = open(first.seats, true, (current) => {
      sent.push(current.updateFor('id-bia'))
    })
    expect(table.receive('id-bia', { type: 'start' })).toEqual({
      ok: false,
      reason: 'host-only',
    })
    expect(sent).toEqual([])
    table.receive(ANA.userId, { type: 'start' })

    const [left, fresh] = sent.map(playing)
    if (!left || !fresh) throw new Error('faltou uma das partidas')
    expect(left.match.state.status).toBe('lost')
    expect(left.match.entries.at(-1)).toEqual([{ type: 'game-abandoned', player: 0 }])
    expect(isRevealed(left.journal, left.match)).toBe(true)
    expect(fresh.match.id).not.toBe(left.match.id)
    expect(fresh.match.state.status).toBe('playing')
    expect(fresh.journal).toBeUndefined()
  })

  it('antes da primeira jogada, só troca a partida', () => {
    const { table: first, open } = newTable()
    enter(first, 'Bia')
    first.receive(ANA.userId, { type: 'start' })
    let sent = 0
    open(first.seats, true, () => sent++).table.receive(ANA.userId, { type: 'start' })
    expect(sent).toBe(1)
  })
})

describe('modo sofá, com quem conduz a mesa sem jogar', () => {
  const HOST = ANA.userId

  /** A Bia e o Caio jogam, e a tela da Ana mostra a mesa. */
  const couchTable = () => {
    const { open } = newTable()
    const opened = open([], false)
    enter(opened.table, 'bia', 'caio')
    return { ...opened, open }
  }

  it('avisa a todos do modo e não ocupa um lugar com a tela', () => {
    const { table } = couchTable()
    expect(table.updateFor(HOST)).toMatchObject({
      stage: 'lobby',
      couch: true,
      seat: NOBODY,
      players: [{ name: 'bia' }, { name: 'caio' }],
    })
    expect(table.updateFor('id-bia')).toMatchObject({ couch: true, seat: 0 })
  })

  it('só começa com dois jogadores sentados', () => {
    const { open } = newTable()
    const { table } = open([], false)
    enter(table, 'bia')
    expect(table.receive(HOST, { type: 'start' })).toEqual({
      ok: false,
      reason: 'too-few-players',
    })
  })

  it('mostra a mesa sem a mão de ninguém', () => {
    const { table } = couchTable()
    expect(table.receive(HOST, { type: 'start' }).ok).toBe(true)
    const update = table.updateFor(HOST)
    if (update.stage !== 'playing') throw new Error('A partida não começou')
    expect(update).not.toHaveProperty('journal')
    expect(update.match.state).toMatchObject({ seat: NOBODY, hand: [] })
    expect(update.match.state.players.map((p) => p.cardCount)).toEqual([7, 7])
    expect(table.updateFor('id-bia')).toMatchObject({ stage: 'playing', couch: true })
  })

  it('a tela não joga por ninguém', () => {
    const { table } = couchTable()
    table.receive(HOST, { type: 'start' })
    expect(table.receive(HOST, { type: 'yield' })).toEqual({
      ok: false,
      reason: 'not-seated',
    })
  })

  it('reabre no mesmo modo e na mesma partida', () => {
    const { table, open } = couchTable()
    table.receive(HOST, { type: 'start' })
    const { table: reopened } = open(table.seats, true)
    const before = table.updateFor(HOST)
    const after = reopened.updateFor(HOST)
    if (before.stage !== 'playing' || after.stage !== 'playing')
      throw new Error('A partida não continuou')
    expect(after.couch).toBe(true)
    expect(after.match).toEqual(before.match)
  })

  it('quem não se sentou continua sem ver a partida', () => {
    const { table } = couchTable()
    table.receive(HOST, { type: 'start' })
    table.connect('id-davi')
    expect(table.updateFor('id-davi')).toEqual({ stage: 'closed', waiting: false })
  })
})

describe('quem sai da mesa', () => {
  const HOST = ANA.userId
  const gone = (table: Table, userId: string) => {
    table.disconnect(userId)
    table.handOver(userId)
  }
  const names = (table: Table) => table.seats.map(({ name }) => name).toSorted()
  const threeAtTable = () => {
    const { table } = newTable()
    enter(table, 'Bia', 'Caio')
    table.receive(HOST, { type: 'start' })
    return table
  }

  it('um bot joga no lugar, até a pessoa voltar', () => {
    const start = () => startMatch(rulesFor(3), 'x', seededRandom(1))
    const table = createTable({
      hostId: HOST,
      random: inArrivalOrder,
      seats: ['Bia', 'Caio', 'Ana'].map((name) => ({
        userId: `id-${name.toLowerCase()}`,
        name,
      })),
      started: true,
      matchesFor: () => ({ open: start, restart: start }),
      onChange: () => {},
    })
    for (const id of ['id-bia', 'id-caio']) table.handOver(id)
    expect(playing(table.updateFor(HOST)).players[0]).toMatchObject({ bot: true })

    // Os bots jogam até chegar a vez da Ana ou a partida acabar.
    let plays = 0
    while (table.botTurn && plays < 50) {
      table.playBot()
      plays++
    }
    expect(plays).toBeGreaterThan(0)
    expect(table.botTurn).toBe(false)
    expect(playing(table.updateFor(HOST)).match.entries).toHaveLength(plays + 1)

    table.connect('id-bia')
    expect(playing(table.updateFor(HOST)).players[0]).toMatchObject({ bot: false })
  })

  it('quem está presente não é trocado por um bot', () => {
    const table = threeAtTable()
    table.handOver('id-bia')
    expect(table.bots.size).toBe(0)
  })

  it('a partida nova começa sem quem saiu, e ele entra na seguinte', () => {
    const table = threeAtTable()
    gone(table, 'id-bia')
    expect(table.receive(HOST, { type: 'start' })).toEqual({ ok: true })
    expect(names(table)).toEqual(['Ana', 'Caio'])
    expect(playing(table.updateFor(HOST)).match.state.players).toHaveLength(2)

    table.connect('id-bia')
    expect(table.updateFor('id-bia')).toEqual({ stage: 'closed', waiting: true })
    table.receive(HOST, { type: 'start' })
    expect(names(table)).toEqual(['Ana', 'Bia', 'Caio'])
  })

  it('quem acabou de cair não perde o lugar na partida nova', () => {
    const table = threeAtTable()
    table.disconnect('id-bia')
    table.receive(HOST, { type: 'start' })
    expect(names(table)).toEqual(['Ana', 'Bia', 'Caio'])
  })

  it('se sobra uma pessoa, a mesa volta a esperar gente', () => {
    const table = threeAtTable()
    gone(table, 'id-bia')
    gone(table, 'id-caio')
    expect(table.receive(HOST, { type: 'start' })).toEqual({ ok: true })
    expect(table.updateFor(HOST)).toMatchObject({
      stage: 'lobby',
      players: [{ name: 'Ana' }],
    })
    enter(table, 'Davi')
    expect(table.receive(HOST, { type: 'start' })).toEqual({ ok: true })
    expect(names(table)).toEqual(['Ana', 'Davi'])
  })
})

describe('quem lidera no modo sofá', () => {
  const HOST = ANA.userId
  const couch = () => {
    const { open } = newTable()
    const { table } = open([], false)
    enter(table, 'Bia', 'Caio', 'Davi')
    return table
  }

  it('é quem se sentou primeiro, e ele começa pelo celular', () => {
    const table = couch()
    expect(table.updateFor('id-bia')).toMatchObject({ leads: true, leader: 'Bia' })
    expect(table.updateFor('id-caio')).toMatchObject({ leads: false, leader: 'Bia' })
    expect(table.updateFor(HOST)).toMatchObject({ leads: true, leader: 'Bia' })
    expect(table.receive('id-caio', { type: 'start' })).toEqual({
      ok: false,
      reason: 'host-only',
    })
    expect(table.receive('id-bia', { type: 'start' })).toEqual({ ok: true })
    // A ordem da partida é sorteada, e a liderança não muda com ela.
    expect(table.receive('id-bia', { type: 'start' })).toEqual({ ok: true })
  })

  it('passa a outro quando ele sai, e a mesa continua', () => {
    const table = couch()
    table.receive('id-bia', { type: 'start' })
    table.disconnect('id-bia')
    expect(table.updateFor('id-caio')).toMatchObject({ leads: true, leader: 'Caio' })
    expect(table.receive('id-caio', { type: 'start' })).toEqual({ ok: true })
  })

  it('sem ninguém presente, os bots param', () => {
    const table = couch()
    table.receive(HOST, { type: 'start' })
    for (const { userId } of table.seats) {
      table.disconnect(userId)
      table.handOver(userId)
    }
    expect(table.botTurn).toBe(false)
  })
})
