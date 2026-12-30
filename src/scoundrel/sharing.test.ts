import { describe, expect, it, vi } from 'vitest'
import { seededRandom } from '../cards'
import { startMatch } from '../journal'
import type { BroadcastHandlers } from '../net/mirror'
import { rules } from './engine'
import { createSharing, type SharingState } from './sharing'
import { toView } from './view'

const { moment, journal } = startMatch(rules, 'partida', seededRandom(1))
const photo = toView(moment, journal)

/** Salas de mentira, que respondem quando o teste mandar. */
const setup = ({
  secure = true,
  isOnline = (): boolean => true,
  items = new Map<string, string>(),
} = {}) => {
  const rooms: {
    name: string
    handlers: BroadcastHandlers
    published: unknown[]
    stopped: boolean
    answer: (roomId: string | Error) => void
  }[] = []
  const states: SharingState[] = []
  const sharing = createSharing({
    canConnect: () => secure,
    isOnline,
    page: 'https://jogo.test/#scoundrel',
    storage: {
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => void items.set(key, value),
      removeItem: (key) => void items.delete(key),
    },
    open: (name, handlers) => {
      let answer: (roomId: string | Error) => void = () => {}
      const roomId = new Promise<string>((resolve, reject) => {
        answer = (reply) => (reply instanceof Error ? reject(reply) : resolve(reply))
      })
      const room = { name, handlers, published: [] as unknown[], stopped: false, answer }
      rooms.push(room)
      return {
        roomId,
        publish: (view) => void room.published.push(view),
        stop: () => {
          room.stopped = true
        },
      }
    },
    onChange: (state) => states.push(state),
  })
  const room = (index = 0) => {
    const found = rooms[index]
    if (!found) throw new Error('sala não aberta')
    return found
  }
  return { sharing, rooms, room, items, state: () => states.at(-1) }
}

const settle = () => new Promise((resolve) => setTimeout(resolve))

describe('transmissão', () => {
  it('envia a foto que já estava na tela e dá o link quando a sala abre', async () => {
    const { sharing, room, state } = setup()
    sharing.publish(photo)
    sharing.start()
    expect(room().published).toEqual([photo])
    expect(state()).toMatchObject({ sharing: true, link: '' })
    room().answer('sala~id')
    await settle()
    expect(state()?.link).toBe('https://jogo.test/#watch=sala%7Eid')
  })

  it('não abre uma segunda sala por cima da primeira', () => {
    const { sharing, rooms } = setup()
    sharing.start()
    sharing.start()
    expect(rooms).toHaveLength(1)
  })

  it('reabre a mesma sala depois de recarregar', () => {
    const before = setup()
    before.sharing.start()
    before.sharing.leave()
    const after = setup({ items: before.items })
    after.sharing.resume()
    expect(after.room().name).toBe(before.room().name)
  })

  it('ao parar, esquece a sala e ignora o que ela ainda responder', async () => {
    const { sharing, room, rooms, state } = setup()
    sharing.start()
    sharing.stop()
    expect(room().stopped).toBe(true)
    room().answer('sala~id')
    room().handlers.onViewers(3)
    await settle()
    expect(state()).toMatchObject({ sharing: false, link: '', viewers: 0, notice: '' })
    sharing.resume()
    expect(rooms).toHaveLength(1)
  })

  it('sem HTTPS, explica e não abre a sala', () => {
    const { sharing, rooms, state } = setup({ secure: false })
    sharing.start()
    expect(rooms).toHaveLength(0)
    expect(state()?.notice).toContain('HTTPS')
  })

  it('sem internet, explica e reabre a sala guardada quando ela volta', () => {
    const before = setup()
    before.sharing.start()
    before.sharing.leave()
    let online = false
    const after = setup({ isOnline: () => online, items: before.items })
    after.sharing.resume()
    after.sharing.start()
    expect(after.rooms).toHaveLength(0)
    expect(after.state()?.notice).toContain('sem internet')
    online = true
    after.sharing.followNetwork(online)
    expect(after.room().name).toBe(before.room().name)
    expect(after.state()?.notice).toBe('')
  })

  it('avisa quando a internet cai no meio da transmissão', () => {
    const { sharing, state } = setup()
    sharing.start()
    sharing.followNetwork(false)
    expect(state()).toMatchObject({ sharing: true })
    expect(state()?.notice).toContain('continua quando')
    sharing.followNetwork(true)
    expect(state()?.notice).toBe('')
  })

  it('avisa que alguém não conseguiu assistir, até alguém conseguir', () => {
    const { sharing, room, state } = setup()
    sharing.start()
    const { onViewers, onBlocked } = room().handlers
    onViewers(2)
    onBlocked()
    onViewers(1)
    expect(state()).toMatchObject({ blocked: true })
    expect(state()?.notice).toContain('conexão direta falhou')
    onViewers(2)
    expect(state()).toMatchObject({ blocked: false, notice: '' })
  })

  it('avisa se a sala não abrir', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { sharing, room, state } = setup()
    sharing.start()
    room().answer(new Error('sem identidade'))
    await settle()
    expect(state()?.notice).toContain('não abriu')
    logged.mockRestore()
  })
})
