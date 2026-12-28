import { joinRoom, roles } from 'trystero'
import type { BroadcastView } from '../scoundrel/view'

const APP_ID = 'web-game-multiplayer-base/scoundrel'
const VIEW = 'view'
/** O Trystero anexa a identidade de quem criou a sala ao nome dela. */
const HOST_ID = /~([0-9A-Za-z]{22})$/

/** O Trystero depende de `crypto.subtle`, que só existe em HTTPS ou localhost. */
export const canConnect = (): boolean => window.isSecureContext

export interface Broadcast {
  /** ID completo da sala, com a identidade do transmissor embutida. */
  readonly roomId: Promise<string>
  publish(view: BroadcastView): void
  stop(): void
}

export interface BroadcastHandlers {
  onViewers(count: number): void
  onUnreachable(): void
}

/**
 * Abre a sala em que só este navegador pode escrever. O Trystero guarda a foto mais
 * recente da partida e a entrega a quem entrar depois.
 */
export const startBroadcast = (
  roomName: string,
  { onViewers, onUnreachable }: BroadcastHandlers,
): Broadcast => {
  const room = joinRoom({ appId: APP_ID, use: [roles({ selfAsAdmin: true })] }, roomName)
  const view = room.makeState<BroadcastView>(VIEW)
  const countViewers = () => onViewers(Object.keys(room.getUsers()).length)
  room.onUserJoin(countViewers)
  room.onUserLeave(countViewers)
  room.onError(({ code }) => {
    if (code === 'relay-failed') onUnreachable()
  })
  return {
    roomId: room.getSelf().then((self) => self.roomId),
    publish: (next) => {
      view
        .set(next)
        .catch((error) => console.error('Falha ao transmitir a jogada', error))
    },
    stop: () => void room.leave(),
  }
}

export type WatchStatus = 'searching' | 'live' | 'host-away' | 'blocked' | 'unreachable'

export interface WatchHandlers {
  onView(view: BroadcastView): void
  onStatus(status: WatchStatus): void
}

/** Assiste a uma sala e devolve a função que sai dela. Lança erro se o link for inválido. */
export const watchBroadcast = (
  roomId: string,
  { onView, onStatus }: WatchHandlers,
): (() => void) => {
  const hostId = roomId.match(HOST_ID)?.[1]
  if (!hostId) throw new Error('O link não identifica o transmissor')

  // Identidade descartável: permite assistir no mesmo navegador que transmite.
  const room = joinRoom({ appId: APP_ID, identity: 'none', use: [roles()] }, roomId)
  const hostIsHere = () => hostId in room.getUsers()

  room.makeState<BroadcastView>(VIEW).onChange((view) => {
    if (view) onView(view)
  })
  room.onUserJoin(({ userId }) => {
    if (userId === hostId) onStatus('live')
  })
  room.onUserLeave(({ userId }) => {
    if (userId === hostId) onStatus('host-away')
  })
  room.onError(({ code }) => {
    if (hostIsHere()) return
    if (code === 'peer-connect-failed') onStatus('blocked')
    if (code === 'relay-failed') onStatus('unreachable')
  })
  return () => void room.leave()
}
