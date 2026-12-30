import type { Room, RoomError } from 'trystero'

/** O Trystero anexa a identidade de quem criou a sala ao nome dela. */
const HOST_ID = /~([0-9A-Za-z]{22})$/

/** O Trystero depende de `crypto.subtle`, que só existe em HTTPS ou localhost. */
export const canConnect = (): boolean => window.isSecureContext

/** Quem criou a sala. Lança erro se o link for inválido. */
export const hostOf = (roomId: string): string => {
  const hostId = roomId.match(HOST_ID)?.[1]
  if (!hostId) throw new Error('O link não identifica quem criou a sala')
  return hostId
}

/** Avisa quando este aparelho perde ou recupera a internet. Devolve como parar. */
export const followNetwork = (onChange: (online: boolean) => void): (() => void) => {
  const change = () => onChange(navigator.onLine)
  addEventListener('online', change)
  addEventListener('offline', change)
  return () => {
    removeEventListener('online', change)
    removeEventListener('offline', change)
  }
}

export const whenOnline = (): Promise<void> =>
  new Promise((resolve) => {
    if (navigator.onLine) resolve()
    else addEventListener('online', () => resolve(), { once: true })
  })

export type HostStatus =
  | 'searching'
  | 'live'
  | 'host-away'
  | 'blocked'
  | 'unreachable'
  | 'offline'
  /** Quem criou a sala usa uma versão do app que esta não sabe ler. */
  | 'newer-version'
  | 'older-version'

/** Sem internet aqui, não dá para dizer que o problema está do outro lado. */
export const unlessOffline = (status: HostStatus): HostStatus =>
  navigator.onLine ? status : 'offline'

/** A conexão direta falhou, e nenhuma outra tentativa com o mesmo aparelho deu certo. */
export const isBlocked = (room: Room, error: RoomError): boolean =>
  error.code === 'peer-connect-failed' && !(error.peerId in room.getPeers())

/** Avisa quando quem criou a sala chega, sai ou não pode ser alcançado. Devolve como parar. */
export const followHost = (
  room: Room,
  hostId: string,
  onStatus: (status: HostStatus) => void,
): (() => void) => {
  room.onUserJoin(({ userId }) => {
    if (userId === hostId) onStatus('live')
  })
  room.onUserLeave(({ userId }) => {
    if (userId === hostId) onStatus(unlessOffline('host-away'))
  })
  room.onError(({ code }) => {
    if (hostId in room.getUsers()) return
    if (code === 'peer-connect-failed') onStatus(unlessOffline('blocked'))
    if (code === 'relay-failed') onStatus(unlessOffline('unreachable'))
  })
  return followNetwork(() => {
    onStatus(unlessOffline(hostId in room.getUsers() ? 'live' : 'searching'))
  })
}
