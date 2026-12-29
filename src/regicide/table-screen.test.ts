import { describe, expect, it } from 'vitest'
import { savedMatches } from '../saved-match'
import { rulesFor } from './engine'
import { createTable, type TableUpdate } from './table'
import {
  BLANK_SCREEN,
  chooseCard,
  followTable,
  isRenewed,
  type TableScreen,
  titleOf,
} from './table-screen'

const ANA = { userId: 'Ana', name: 'Ana' }
const BIA = { userId: 'Bia', name: 'Bia' }

/** A Ana conduz, e joga antes da Bia. */
const newTable = () => {
  const items = new Map<string, string>()
  const table = createTable({
    hostId: ANA.userId,
    random: () => 0.999,
    seats: [ANA, BIA],
    started: false,
    matchesFor: (count) =>
      savedMatches('mesa', rulesFor(count), {
        getItem: (key) => items.get(key) ?? null,
        setItem: (key, value) => void items.set(key, value),
      }),
    onChange: () => {},
  })
  table.connect(BIA.userId)
  return {
    table,
    start: () =>
      expect(table.receive(ANA.userId, { type: 'start' })).toEqual({ ok: true }),
  }
}

const following = (updates: readonly TableUpdate[], from = BLANK_SCREEN): TableScreen =>
  updates.reduce(followTable, from)

describe('a tela de quem está na mesa', () => {
  it('chama quem começa a partida, saindo da sala de espera', () => {
    const { table, start } = newTable()
    const lobby = table.updateFor('Ana')
    start()
    const ana = following([lobby, table.updateFor('Ana')])
    expect(ana).toMatchObject({ stage: 'playing', cue: 'Sua vez', cueIsNew: true })
    expect(titleOf(ana, 'Regicide')).toBe('Sua vez | Regicide')
    const bia = following([lobby, table.updateFor('Bia')])
    expect(bia).toMatchObject({ cue: '', cueIsNew: false })
    expect(titleOf(bia, 'Regicide')).toBe('Regicide')
  })

  it('não chama de novo quem só recarregou a página', () => {
    const { table, start } = newTable()
    start()
    expect(following([table.updateFor('Ana')])).toMatchObject({
      cue: 'Sua vez',
      cueIsNew: false,
    })
  })

  it('chama quem esperava de fora e começa a próxima partida', () => {
    const { table, start } = newTable()
    start()
    const outside = following([{ stage: 'closed', waiting: true }])
    expect(following([table.updateFor('Ana')], outside)).toMatchObject({
      stage: 'playing',
      cue: 'Sua vez',
      cueIsNew: true,
    })
  })

  it('mantém as cartas escolhidas quando alguém só sai ou volta', () => {
    const { table, start } = newTable()
    start()
    const ana = following([table.updateFor('Ana')])
    const [card] = ana.match?.state.hand ?? []
    const chosen = chooseCard(ana, card?.id ?? '')
    expect(chosen.selected).toEqual([card?.id])
    table.disconnect(BIA.userId)
    const after = following([table.updateFor('Ana')], chosen)
    expect(after.selected).toEqual([card?.id])
    expect(after.players[1]?.online).toBe(false)
    expect(chooseCard(after, card?.id ?? '').selected).toEqual([])

    expect(table.receive('Ana', { type: 'play', cardIds: chosen.selected })).toEqual({
      ok: true,
    })
    expect(following([table.updateFor('Ana')], after).selected).toEqual([])
  })

  it('recomeçar no meio troca a tela, avisa os outros e chama de novo', () => {
    const { table, start } = newTable()
    start()
    const ana = following([table.updateFor('Ana')])
    const bia = following([table.updateFor('Bia')])
    start()
    const next = following([table.updateFor('Ana')], ana)
    expect(isRenewed(ana, next)).toBe(true)
    // O texto é o mesmo da partida anterior, mas a vez é nova.
    expect(next).toMatchObject({ cue: 'Sua vez', cueIsNew: true, notice: '' })
    expect(following([table.updateFor('Bia')], bia).notice).toContain('começou outra')
  })

  it('a partida largada não aparece: a próxima vem logo atrás', () => {
    const { table, start } = newTable()
    start()
    const bia = following([table.updateFor('Bia')])
    const update = table.updateFor('Bia')
    if (update.stage !== 'playing') throw new Error('fora da partida')
    const abandoned = {
      ...update,
      match: {
        ...update.match,
        entries: [...update.match.entries, [{ type: 'game-abandoned' }]],
      },
    } as TableUpdate
    const after = followTable(bia, abandoned)
    expect(after.match).toBe(bia.match)
    expect(isRenewed(bia, after)).toBe(false)
  })

  it('voltar à sala de espera limpa a partida', () => {
    const { table, start } = newTable()
    const lobby = table.updateFor('Ana')
    start()
    const ana = following([table.updateFor('Ana')])
    const after = following([lobby], { ...ana, notice: 'algo' })
    expect(isRenewed(ana, after)).toBe(true)
    expect(after).toMatchObject({ stage: 'lobby', match: null, cue: '', notice: '' })
    expect(titleOf(after, 'Regicide')).toBe('Regicide')
  })
})
