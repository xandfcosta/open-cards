import { joinRoom, roles } from 'trystero'
import { followHost, type HostStatus, hostOf } from './host-room'

const APP_ID = 'web-game-multiplayer-base/table'
const UPDATE = 'update'
const REQUEST = 'request'
/** Um pedido é um comando curto; o resto é abuso. */
const MAX_REQUEST_BYTES = 4096
const REQUEST_TIMEOUT_MS = 10_000

/** Tudo trafega como texto JSON, e o que chega é `unknown` até alguém conferir. */
const parse = (text: unknown): unknown => {
  try {
    return typeof text === 'string' ? JSON.parse(text) : undefined
  } catch {
    return undefined
  }
}

export interface HostedRoom {
  readonly roomId: string
  readonly hostId: string
  /** Envia só a este usuário. */
  send(userId: string, update: unknown): void
  /** Termina quando a sala fecha, e só então dá para reabri-la. */
  leave(): Promise<void>
}

export interface HostHandlers {
  /** `userId` é a identidade que a conexão garante. O retorno é a resposta. */
  onRequest(userId: string, message: unknown): unknown
  onConnect(userId: string): void
  onDisconnect(userId: string): void
  onUnreachable(): void
}

/** Abre a sala de quem conduz a mesa. O mesmo nome, no mesmo navegador, reabre a mesma sala. */
export const openTableRoom = async (
  roomName: string,
  handlers: HostHandlers,
): Promise<HostedRoom> => {
  const room = joinRoom({ appId: APP_ID, use: [roles({ selfAsAdmin: true })] }, roomName)
  const updates = room.makeAction<string>(UPDATE)
  const requests = room.makeAction<string, string>(REQUEST, { kind: 'request' })
  const { roomId, userId: hostId } = await room.getSelf()

  requests.onReceive(({ byteLength }) => byteLength <= MAX_REQUEST_BYTES)
  requests.onRequest((text, { userId }) =>
    JSON.stringify(handlers.onRequest(userId, parse(text))),
  )
  // Cada aba nova precisa da foto atual, mesmo que o usuário já esteja em outra.
  room.onPeerJoin(({ userId }) => handlers.onConnect(userId), { replay: true })
  room.onUserLeave(({ userId }) => handlers.onDisconnect(userId))
  room.onError(({ code }) => {
    if (code === 'relay-failed') handlers.onUnreachable()
  })
  return {
    roomId,
    hostId,
    send: (userId, update) => {
      // Sem destino, o Trystero enviaria a todos, e a mensagem tem a mão de um jogador.
      if (!userId) throw new Error('A atualização precisa de um destino')
      updates
        .send(JSON.stringify(update), { target: userId })
        .catch((error) => console.error('Falha ao enviar a atualização', error))
    },
    leave: async () => {
      await room.leave()
    },
  }
}

/** `own-table`: o link foi aberto no navegador que criou a mesa. */
export type GuestStatus = HostStatus | 'own-table'

export interface GuestHandlers {
  onUpdate(update: unknown): void
  onStatus(status: GuestStatus): void
}

export interface JoinedRoom {
  /** Rejeita se quem conduz a mesa não responder. */
  request(message: unknown): Promise<unknown>
  leave(): void
}

/** Entra na sala de outra pessoa. Lança erro se o link for inválido. */
export const joinTableRoom = (
  roomId: string,
  { onUpdate, onStatus }: GuestHandlers,
): JoinedRoom => {
  const hostId = hostOf(roomId)
  const room = joinRoom({ appId: APP_ID, use: [roles()] }, roomId)
  const updates = room.makeAction<string>(UPDATE)
  const requests = room.makeAction<string, string>(REQUEST, { kind: 'request' })

  // Outro convidado também poderia enviar uma atualização: só vale a de quem criou a sala.
  updates.onMessage((text, { userId }) => {
    if (userId === hostId) onUpdate(parse(text))
  })
  followHost(room, hostId, onStatus)
  room
    .getSelf()
    .then(({ userId }) => {
      if (userId === hostId) onStatus('own-table')
    })
    .catch((error) => console.error('Falha ao obter a identidade', error))
  return {
    request: async (message) =>
      parse(
        await requests.request(JSON.stringify(message), {
          target: hostId,
          timeoutMs: REQUEST_TIMEOUT_MS,
        }),
      ),
    leave: () => void room.leave(),
  }
}
