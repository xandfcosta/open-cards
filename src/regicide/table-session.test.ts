import { afterEach, describe, expect, it, vi } from 'vitest'
import { seededRandom } from '../cards'
import type { PastMatch } from '../match-archive'
import type { Connections } from '../net/connection'
import type { GuestHandlers, HostHandlers } from '../net/table-room'
import type { TableUpdate } from './table'
import { createTables, type SessionStatus, type TableSession } from './table-session'

/** O que passa pela rede vira texto, e quem recebe não divide objetos com quem enviou. */
const overWire = (message: unknown) => JSON.parse(JSON.stringify(message))

/** Salas de mentira, que ligam navegadores sem internet. */
const createNetwork = () => {
  const rooms = new Map<
    string,
    { hostId: string; handlers: HostHandlers; guests: Map<string, GuestHandlers> }
  >()
  return {
    /** Roda antes de cada sala abrir. */
    beforeOpen: async (_handlers: HostHandlers): Promise<void> => {},
    /** Quem não termina de receber o que lhe mandam. */
    stuck: new Set<string>(),
    rooms,
    drop(roomId: string, userId: string) {
      const room = rooms.get(roomId)
      room?.guests.delete(userId)
      room?.handlers.onDisconnect(userId)
    },
  }
}
type Network = ReturnType<typeof createNetwork>

const sessions: TableSession[] = []
afterEach(() => {
  for (const session of sessions.splice(0)) session.leave()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Um navegador, com armazenamento e reservas que as abas dele dividem. */
const createBrowser = (network: Network, userId: string) => {
  const items = new Map<string, string>()
  const reserved = new Set<string>()
  const kept: Omit<PastMatch, 'playedAt'>[] = []
  let online = true
  let goOnline = () => {}

  const openTab = () => {
    const tables = createTables({
      openRoom: async (roomName, handlers) => {
        const roomId = `${roomName}~${userId}`
        await network.beforeOpen(handlers)
        const guests = new Map<string, GuestHandlers>()
        network.rooms.set(roomId, { hostId: userId, handlers, guests })
        return {
          roomId,
          hostId: userId,
          send: async (to, update) => {
            guests.get(to)?.onUpdate(overWire(update))
            if (network.stuck.has(to)) await new Promise(() => {})
          },
          sendConnections: (to, connections) =>
            guests.get(to)?.onConnections(new Map(overWire([...connections]))),
          leave: async () => {
            network.rooms.delete(roomId)
            for (const [guest, { onStatus }] of [...guests]) {
              onStatus('host-away')
              handlers.onDisconnect(guest)
            }
          },
        }
      },
      joinRoom: (roomId, handlers) => {
        const room = network.rooms.get(roomId)
        if (!room) throw new Error('link inválido')
        room.guests.set(userId, handlers)
        room.handlers.onConnect(userId)
        return {
          request: async (message) =>
            overWire(room.handlers.onRequest(userId, overWire(message))),
          leave: () => network.drop(roomId, userId),
        }
      },
      storage: {
        getItem: (key) => items.get(key) ?? null,
        setItem: (key, value) => void items.set(key, value),
        removeItem: (key) => void items.delete(key),
      },
      isOnline: () => online,
      whenOnline: () =>
        new Promise((resolve) => {
          goOnline = resolve
        }),
      reserve: async (key) => {
        if (reserved.has(key)) return null
        reserved.add(key)
        return async () => void reserved.delete(key)
      },
      freshRandom: () => seededRandom(1),
      keepMatch: async (match) => void kept.push(match),
    })

    const follow = () => {
      const updates: TableUpdate[] = []
      const statuses: SessionStatus[] = []
      const links: string[] = []
      const pings: string[][] = []
      return {
        updates,
        statuses,
        links,
        pings,
        handlers: {
          onConnections: (connections: Connections) =>
            void pings.push(
              [...connections].map(
                ([name, { path, ms }]) => `${name}: ${path}, ${ms} ms`,
              ),
            ),
          onUpdate: (update: TableUpdate) => void updates.push(update),
          onStatus: (status: SessionStatus) => void statuses.push(status),
          onOpen: (roomId: string) => void links.push(roomId),
        },
      }
    }
    return {
      tables,
      host: (name: string | null) => {
        const { handlers, ...seen } = follow()
        const session = tables.host(name, handlers)
        sessions.push(session)
        return { session, ...seen }
      },
      join: (roomId: string) => {
        const { handlers, ...seen } = follow()
        const session = tables.join(roomId, handlers)
        sessions.push(session)
        return { session, ...seen }
      },
    }
  }

  return {
    openTab,
    reserved,
    kept,
    setOnline: (value: boolean) => {
      online = value
      if (value) goOnline()
    },
  }
}

type Side = { updates: TableUpdate[]; statuses: SessionStatus[] }

const matchOf = ({ updates }: Side) => {
  const last = updates.at(-1)
  if (last?.stage !== 'playing') throw new Error(`fora da partida: ${last?.stage}`)
  return last
}

const opened = async (side: Side & { links: string[] }): Promise<string> => {
  await vi.waitFor(() => expect(side.links).toHaveLength(1))
  return side.links[0] ?? ''
}

/** A Ana conduz a mesa, e a Bia entra pelo link. */
const twoPlayers = async () => {
  const network = createNetwork()
  const browser = createBrowser(network, 'ana')
  const tab = browser.openTab()
  const ana = tab.host('Ana')
  const roomId = await opened(ana)
  const bia = createBrowser(network, 'bia').openTab().join(roomId)
  await vi.waitFor(() => expect(bia.updates).toHaveLength(1))
  await bia.session.request({ type: 'sit', name: 'Bia' })
  return { network, browser, tab, ana, bia, roomId }
}

describe('sessão da mesa', () => {
  it('cada um recebe só o que pode ver', async () => {
    const { ana, bia, browser } = await twoPlayers()
    expect(await ana.session.request({ type: 'start' })).toEqual({ ok: true })
    const [hers, his] = [matchOf(ana), matchOf(bia)]
    expect(hers.match.id).toBe(his.match.id)
    expect(hers.players[hers.match.state.seat]?.name).toBe('Ana')
    expect(his.players[his.match.state.seat]?.name).toBe('Bia')
    expect(hers.match.state.hand).not.toEqual(his.match.state.hand)
    expect(bia.updates.some((update) => 'journal' in update)).toBe(false)
    expect(browser.kept.at(-1)?.seat).toBe(hers.match.state.seat)
  })

  it('todos os sentados recebem a medida de cada um, e só eles', async () => {
    const { network, ana, bia, roomId } = await twoPlayers()
    const caio = createBrowser(network, 'caio').openTab().join(roomId)
    await vi.waitFor(() => expect(caio.updates).not.toHaveLength(0))
    const room = network.rooms.get(roomId)
    room?.handlers.onConnection('bia', { path: 'local', ms: 12 })
    // Quem abriu o link e ainda não se sentou não tem card.
    room?.handlers.onConnection('caio', { path: 'local', ms: 9 })
    expect(ana.pings).toEqual([['Bia: local, 12 ms']])
    expect(bia.pings).toEqual(ana.pings)
    expect(caio.pings).toEqual([])

    await caio.session.request({ type: 'sit', name: 'Caio' })
    room?.handlers.onConnection('caio', { path: 'internet', ms: 40 })
    expect(caio.pings).toEqual([['Bia: local, 12 ms', 'Caio: internet, 40 ms']])

    bia.session.leave()
    ana.session.leave()
    room?.handlers.onConnection('bia', { path: 'local', ms: 12 })
    expect(ana.pings).toHaveLength(2)
  })

  it('recarregar continua a mesma partida, na mesma sala', async () => {
    const { ana, bia, browser, roomId } = await twoPlayers()
    await ana.session.request({ type: 'start' })
    const before = matchOf(ana).match
    ana.session.leave()
    await vi.waitFor(() => expect(bia.statuses.at(-1)).toBe('host-away'))

    const again = browser.openTab().host('Ana')
    expect(await opened(again)).toBe(roomId)
    expect(matchOf(again).match).toEqual(before)
  })

  it('depois de a sala não abrir, dá para tentar de novo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const network = createNetwork()
    const tab = createBrowser(network, 'ana').openTab()
    network.beforeOpen = async () => {
      throw new Error('não abriu')
    }
    const first = tab.host('Ana')
    await vi.waitFor(() => expect(first.statuses).toEqual(['failed']))
    expect(await first.session.request({ type: 'start' })).toMatchObject({ ok: false })

    network.beforeOpen = async () => {}
    const second = tab.host('Ana')
    await opened(second)
    expect(second.statuses).toEqual(['live'])
  })

  it('sair enquanto a sala abre não prende a mesa', async () => {
    const network = createNetwork()
    const tab = createBrowser(network, 'ana').openTab()
    let finish = () => {}
    const slowly = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    network.beforeOpen = slowly
    const first = tab.host('Ana')
    await vi.waitFor(() => expect(slowly).toHaveBeenCalled())
    first.session.leave()
    network.beforeOpen = async () => {}
    const second = tab.host('Ana')
    finish()
    await opened(second)
    expect(first).toMatchObject({ updates: [], statuses: [], links: [] })
    expect(second.statuses).toEqual(['live'])
    expect(network.rooms.size).toBe(1)
  })

  it('duas abas não conduzem a mesma mesa', async () => {
    const { ana, browser } = await twoPlayers()
    const other = browser.openTab().host('Ana')
    await vi.waitFor(() => expect(other.statuses).toEqual(['other-tab']))
    ana.session.leave()
    await vi.waitFor(() => expect(browser.reserved.size).toBe(0))
    await opened(browser.openTab().host('Ana'))
  })

  it('não perde quem chega enquanto a mesa é montada', async () => {
    const network = createNetwork()
    network.beforeOpen = async ({ onConnect }) => onConnect('bia')
    const ana = createBrowser(network, 'ana').openTab().host('Ana')
    await opened(ana)
    network.beforeOpen = async () => {}
    const { hostId, handlers } = [...network.rooms.values()][0] ?? {}
    expect(hostId).toBe('ana')
    expect(handlers?.onRequest('bia', { type: 'sit', name: 'Bia' })).toEqual({ ok: true })
    expect(ana.updates.at(-1)).toMatchObject({
      players: [{ name: 'Ana' }, { name: 'Bia', online: true }],
    })
  })

  it('avisa que alguém não conseguiu entrar, até alguém conseguir', async () => {
    const network = createNetwork()
    const ana = createBrowser(network, 'ana').openTab().host('Ana')
    await opened(ana)
    const { handlers } = [...network.rooms.values()][0] ?? {}
    handlers?.onBlocked()
    expect(ana.statuses.at(-1)).toBe('guest-blocked')
    handlers?.onConnect('bia')
    expect(ana.statuses.at(-1)).toBe('live')

    handlers?.onRequest('bia', { type: 'sit', name: 'Bia' })
    await ana.session.request({ type: 'start' })
    handlers?.onBlocked()
    expect(ana.statuses.at(-1)).toBe('live')
  })

  it('sem internet, espera ela voltar', async () => {
    const browser = createBrowser(createNetwork(), 'ana')
    browser.setOnline(false)
    const ana = browser.openTab().host('Ana')
    expect(ana.statuses).toEqual(['offline'])
    browser.setOnline(true)
    await opened(ana)
    expect(ana.statuses).toEqual(['offline', 'live'])
  })

  it('avisa que o link não vale', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const bia = createBrowser(createNetwork(), 'bia').openTab().join('nada')
    await vi.waitFor(() => expect(bia.statuses).toEqual(['searching', 'invalid-link']))
  })
})

describe('encerrar a mesa', () => {
  it('avisa os convidados, e eles não a dão como caída', async () => {
    const { ana, bia, tab, network, roomId } = await twoPlayers()
    await ana.session.request({ type: 'start' })
    const room = network.rooms.get(roomId)
    await ana.session.close()
    expect(bia.updates.at(-1)).toEqual({ stage: 'closed', waiting: false, ended: true })
    expect(bia.statuses).not.toContain('host-away')
    expect(network.rooms.size).toBe(0)

    // Um aviso atrasado da sala não traz a mesa de volta.
    room?.handlers.onConnect('caio')
    expect(tab.tables.hasSaved()).toBe(false)
    const next = tab.host('Ana')
    expect(await opened(next)).not.toBe(roomId)
  })

  it('não espera para sempre por quem não recebe o aviso', async () => {
    const { ana, network } = await twoPlayers()
    network.stuck.add('bia')
    vi.useFakeTimers()
    const closing = ana.session.close()
    await vi.advanceTimersByTimeAsync(1_000)
    await closing
    expect(network.rooms.size).toBe(0)
  })

  it('também vale enquanto a sala ainda abre', async () => {
    const network = createNetwork()
    const tab = createBrowser(network, 'ana').openTab()
    const ana = tab.host('Ana')
    await ana.session.close()
    expect(tab.tables.hasSaved()).toBe(false)
    expect(network.rooms.size).toBe(0)
    expect(ana.updates).toEqual([])
  })
})
