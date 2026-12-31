import { describe, expect, it } from 'vitest'
import { seededRandom } from '../cards'
import { type GameState, newGame } from './engine'
import { NOBODY, seenFrom } from './seat'
import { adviceFor, cueOf, lobbyPlayers, lobbySeats, withoutHost } from './table-view'

const journal = { id: 'partida', entries: [] }

const cueFor = (seat: number, rest: Partial<GameState> = {}) =>
  cueOf(seenFrom(seat, { ...newGame(2, seededRandom(1)), ...rest }, journal).state, [
    'Ana',
    'Bia',
  ])

describe('aviso da vez', () => {
  it('diz a quem está na vez o que se espera dele', () => {
    expect(cueFor(0)).toBe('Sua vez')
    expect(cueFor(0, { phase: 'suffer' })).toBe('Defenda-se')
    expect(cueFor(0, { phase: 'choose-next' })).toBe('Escolha quem joga')
  })

  it('diz de quem é a vez na tela que todos veem', () => {
    expect(cueFor(NOBODY)).toBe('Vez de Ana')
    expect(cueFor(NOBODY, { phase: 'suffer', current: 1 })).toBe('Bia, defenda-se')
    expect(cueFor(NOBODY, { status: 'won' })).toBe('')
  })

  it('fica vazio para os outros e depois do fim', () => {
    expect(cueFor(1)).toBe('')
    expect(cueFor(0, { status: 'lost' })).toBe('')
  })
})

describe('ligação de cada jogador', () => {
  const players = [
    { name: 'Ana', online: true, bot: false },
    { name: 'Bia', online: false, bot: false },
    { name: 'Caio', online: false, bot: true },
  ]
  const links = (list: Parameters<typeof lobbyPlayers>[0]) =>
    lobbySeats(lobbyPlayers(list, 0)).map(({ link }) => link)

  it('distingue quem está, quem caiu, quem tem um bot no lugar e o lugar livre', () => {
    expect(links(players)).toEqual(['online', 'away', 'bot', 'free'])
    expect(lobbyPlayers(players, 0)[1]?.note).toBe('Caiu')
  })

  it('diz o caminho e o tempo só de quem está conectado', () => {
    const measured = new Map([
      ['Ana', { path: 'local', ms: 0.4 }],
      ['Bia', { path: 'internet', ms: 48.6 }],
    ] as const)
    const [ana, bia] = lobbyPlayers(players, 0, {
      connections: measured,
      hostName: '',
    })
    expect(ana).toMatchObject({
      pathName: 'LAN',
      ping: '1 ms',
      linkText: 'Conectado por LAN, 1 ms',
    })
    expect(bia).toMatchObject({ pathName: '', ping: '', linkText: 'Sem conexão' })
    expect(lobbySeats([])[0]).toMatchObject({ pathName: '', ping: '' })
  })

  it('sem saber o caminho, diz só o tempo', () => {
    const measured = new Map([['Ana', { path: 'unknown', ms: 30 }]] as const)
    const [ana] = lobbyPlayers(players, 0, { connections: measured, hostName: '' })
    expect(ana?.linkText).toBe('Conectado, 30 ms')
  })

  it('marca quem conduz a mesa, enquanto ele está nela', () => {
    const links = { connections: new Map(), hostName: 'Ana' }
    expect(lobbyPlayers(players, 1, links)[0]).toMatchObject({
      path: 'host',
      pathName: 'Anfitrião',
      ping: '',
      linkText: 'Conectado, anfitrião',
    })
    const alone = lobbyPlayers(withoutHost(players, 'Ana'), 1, links)
    expect(alone[0]).toMatchObject({ pathName: '', linkText: 'Sem conexão' })
  })

  it('quem perde de vista a mesa não vê mais quem a conduz como conectado', () => {
    expect(links(withoutHost(players, 'Ana'))[0]).toBe('away')
  })
})

describe('o que se diz na sala de espera', () => {
  const people = (...names: string[]) =>
    names.map((name) => ({ name, online: true, bot: false }))

  it('avisa que falta gente, seja quem for', () => {
    for (const leads of [true, false])
      expect(
        adviceFor({ leads, leader: 'Ana', players: people('Ana') }, false),
      ).toContain('ao menos 2 pessoas')
  })

  it('diz aos outros quem começa, e nada a quem só precisa começar', () => {
    const players = people('Ana', 'Bia')
    expect(adviceFor({ leads: true, leader: 'Ana', players }, false)).toBe('')
    expect(adviceFor({ leads: false, leader: 'Ana', players }, false)).toContain(
      'quando Ana quiser',
    )
    expect(adviceFor({ leads: true, leader: 'Ana', players }, true)).toContain(
      'Ana começa pelo celular',
    )
  })
})
