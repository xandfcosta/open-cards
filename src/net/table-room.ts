import { joinRoom, type Room, roles } from 'trystero'
import { type Connection, type Connections, pathOf, readConnections } from './connection'
import {
  followHost,
  followNetwork,
  type HostStatus,
  hostOf,
  isBlocked,
  unlessOffline,
} from './host-room'
import { mark, readMessages, TABLE_FORMAT } from './message-format'
import { listenPulse, type PulseSetup } from './pulse'

const APP_ID = 'web-game-multiplayer-base/table'
const UPDATE = 'update'
const REQUEST = 'request'
/** Fora da atualização: vai a cada poucos segundos, e a partida inteira iria junto. */
const CONNECTIONS = 'connections'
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

/**
 * Acompanha quem está na sala e sai dela ao fechar a página. O Trystero já se despede no
 * `beforeunload`, que o iPhone não dispara. Devolve como sair.
 */
const attend = (
  room: Room,
  {
    onConnection,
    ...pulse
  }: Pick<PulseSetup, 'onSilent' | 'onBack'> & {
    onConnection?(userId: string, connection: Connection): void
  },
  stopFollowing: () => void,
) => {
  const stopPulse = listenPulse({
    ...pulse,
    users: () =>
      Object.fromEntries(
        Object.entries(room.getUsers()).map(([userId, { peerIds }]) => [userId, peerIds]),
      ),
    ping: room.ping,
    onAnswer: async (userId, peerId, ms) => {
      if (!onConnection) return
      const peer = room.getPeers()[peerId]
      onConnection(userId, { path: await pathOf(peer?.connection ?? null), ms })
    },
  })
  const leave = async () => {
    stopPulse()
    stopFollowing()
    removeEventListener('pagehide', leaveForGood)
    await room.leave()
  }
  const leaveForGood = ({ persisted }: PageTransitionEvent) => {
    void leave()
    // A página pode voltar de onde parou, mas a sala dela já foi fechada.
    if (persisted) addEventListener('pageshow', () => location.reload(), { once: true })
  }
  addEventListener('pagehide', leaveForGood)
  return leave
}

export interface HostedRoom {
  readonly roomId: string
  readonly hostId: string
  /** Envia só a este usuário. Termina quando a mensagem saiu, ou falhou. */
  send(userId: string, update: object): Promise<void>
  /** Conta só a este usuário como está a ligação de cada jogador. */
  sendConnections(userId: string, connections: Connections): void
  /** Termina quando a sala fecha, e só então dá para reabri-la. */
  leave(): Promise<void>
}

export interface HostHandlers {
  /** `userId` é a identidade que a conexão garante. O retorno é a resposta. */
  onRequest(userId: string, message: unknown): unknown
  onConnect(userId: string): void
  onDisconnect(userId: string): void
  /** A cada poucos segundos, para cada pessoa que responde. */
  onConnection(userId: string, connection: Connection): void
  onUnreachable(): void
  /** Alguém achou a sala, mas a conexão direta com esse aparelho falhou. */
  onBlocked(): void
  onNetwork(online: boolean): void
}

/** Abre a sala de quem conduz a mesa. O mesmo nome, no mesmo navegador, reabre a mesma sala. */
export const openTableRoom = async (
  roomName: string,
  handlers: HostHandlers,
): Promise<HostedRoom> => {
  const room = joinRoom({ appId: APP_ID, use: [roles({ selfAsAdmin: true })] }, roomName)
  const updates = room.makeAction<string>(UPDATE)
  const requests = room.makeAction<string, string>(REQUEST, { kind: 'request' })
  const measures = room.makeAction<string>(CONNECTIONS)
  const { roomId, userId: hostId } = await room.getSelf()

  requests.onReceive(({ byteLength }) => byteLength <= MAX_REQUEST_BYTES)
  requests.onRequest((text, { userId }) =>
    JSON.stringify(handlers.onRequest(userId, parse(text))),
  )
  // Cada aba nova precisa da foto atual, mesmo que o usuário já esteja em outra.
  room.onPeerJoin(({ userId }) => handlers.onConnect(userId), { replay: true })
  room.onUserLeave(({ userId }) => handlers.onDisconnect(userId))
  room.onError((error) => {
    if (error.code === 'relay-failed') handlers.onUnreachable()
    if (isBlocked(room, error)) handlers.onBlocked()
  })
  const leave = attend(
    room,
    {
      onSilent: handlers.onDisconnect,
      onBack: handlers.onConnect,
      onConnection: handlers.onConnection,
    },
    followNetwork(handlers.onNetwork),
  )
  return {
    roomId,
    hostId,
    leave,
    send: (userId, update) => {
      // Sem destino, o Trystero enviaria a todos, e a mensagem tem a mão de um jogador.
      if (!userId) throw new Error('A atualização precisa de um destino')
      return updates
        .send(JSON.stringify(mark(update, TABLE_FORMAT)), { target: userId })
        .catch((error) => console.error('Falha ao enviar a atualização', error))
    },
    sendConnections: (userId, connections) => {
      measures
        .send(JSON.stringify([...connections]), { target: userId })
        .catch((error) => console.error('Falha ao enviar as medidas', error))
    },
  }
}

/** `own-table`: o link foi aberto no navegador que criou a mesa. */
export type GuestStatus = HostStatus | 'own-table'

export interface GuestHandlers {
  onUpdate(update: unknown): void
  onStatus(status: GuestStatus): void
  /** A cada poucos segundos: a ligação de cada jogador com quem conduz a mesa. */
  onConnections(connections: Connections): void
}

export interface JoinedRoom {
  /** Rejeita se quem conduz a mesa não responder. */
  request(message: unknown): Promise<unknown>
  leave(): void
}

/** Entra na sala de outra pessoa. Lança erro se o link for inválido. */
export const joinTableRoom = (
  roomId: string,
  { onUpdate, onStatus: report, onConnections }: GuestHandlers,
): JoinedRoom => {
  const { receive, onStatus } = readMessages({
    format: TABLE_FORMAT,
    onMessage: onUpdate,
    onStatus: report,
  })
  const hostId = hostOf(roomId)
  const room = joinRoom({ appId: APP_ID, use: [roles()] }, roomId)
  const updates = room.makeAction<string>(UPDATE)
  const requests = room.makeAction<string, string>(REQUEST, { kind: 'request' })

  // Outro convidado também poderia enviar uma atualização: só vale a de quem criou a sala.
  updates.onMessage((text, { userId }) => {
    if (userId === hostId) receive(parse(text))
  })
  room.makeAction<string>(CONNECTIONS).onMessage((text, { userId }) => {
    if (userId === hostId) onConnections(readConnections(parse(text)))
  })
  const pulse = {
    onSilent: (userId: string) => {
      if (userId === hostId) onStatus(unlessOffline('host-away'))
    },
    onBack: (userId: string) => {
      if (userId === hostId) onStatus('live')
    },
  }
  const leave = attend(room, pulse, followHost(room, hostId, onStatus))
  room
    .getSelf()
    .then(({ userId }) => {
      if (userId === hostId) report('own-table')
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
    leave: () => void leave(),
  }
}
