import { joinRoom, roles } from 'trystero'
import type { GameView } from '../scoundrel/view'
import { followHost, type HostStatus, hostOf } from './host-room'

const APP_ID = 'web-game-multiplayer-base/scoundrel'
const VIEW = 'view'

export interface Broadcast {
  /** ID completo da sala, com a identidade do transmissor embutida. */
  readonly roomId: Promise<string>
  publish(view: GameView): void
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
  const view = room.makeState<GameView>(VIEW)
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

export interface WatchHandlers {
  onView(view: GameView): void
  onStatus(status: HostStatus): void
}

/** Assiste a uma sala e devolve a função que sai dela. Lança erro se o link for inválido. */
export const watchBroadcast = (
  roomId: string,
  { onView, onStatus }: WatchHandlers,
): (() => void) => {
  const hostId = hostOf(roomId)
  // Identidade descartável: permite assistir no mesmo navegador que transmite.
  const room = joinRoom({ appId: APP_ID, identity: 'none', use: [roles()] }, roomId)
  room.makeState<GameView>(VIEW).onChange((view) => {
    if (view) onView(view)
  })
  const stopFollowing = followHost(room, hostId, onStatus)
  return () => {
    stopFollowing()
    void room.leave()
  }
}
