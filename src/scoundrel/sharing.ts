import type { startBroadcast } from '../net/mirror'
import { linkTo } from '../net/room-link'
import type { BroadcastView } from './view'

const ROOM_KEY = 'scoundrel:room'

export interface SharingState {
  readonly sharing: boolean
  /** Vazio enquanto a sala abre. */
  readonly link: string
  readonly viewers: number
  readonly notice: string
}

export interface SharingSetup {
  readonly open: typeof startBroadcast
  readonly canConnect: () => boolean
  readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  /** Endereço do jogo, de onde sai o link. */
  readonly page: string
  onChange(state: SharingState): void
}

export interface Sharing {
  /** Guarda a foto atual e a envia, se houver transmissão. */
  publish(view: BroadcastView): void
  start(): void
  /** Encerra de vez: o link deixa de valer. */
  stop(): void
  /** Reabre a sala que estava no ar antes de a página recarregar. */
  resume(): void
  /** Sai da sala sem esquecê-la, para que `resume` a reabra. */
  leave(): void
}

const OFF: SharingState = { sharing: false, link: '', viewers: 0, notice: '' }

/** A transmissão de uma partida: abrir, reabrir e encerrar a sala, e o que avisar disso. */
export const createSharing = ({
  open,
  canConnect,
  storage,
  page,
  onChange,
}: SharingSetup): Sharing => {
  let state = OFF
  let latest: BroadcastView | null = null
  let broadcast: ReturnType<typeof startBroadcast> | null = null

  const change = (next: Partial<SharingState>) => {
    state = { ...state, ...next }
    onChange(state)
  }

  const share = (roomName: string) => {
    if (broadcast) return
    if (!canConnect()) {
      change({ notice: 'Para transmitir, abra o jogo por HTTPS ou localhost.' })
      return
    }
    // A sala pode responder depois de encerrada, e aí a resposta não vale mais nada.
    const whileOpen = (next: Partial<SharingState>) => {
      if (broadcast === started) change(next)
    }
    const started = open(roomName, {
      onViewers: (viewers) => whileOpen({ viewers }),
      onUnreachable: () =>
        whileOpen({
          notice: 'Sem acesso aos servidores de encontro. Verifique a internet.',
        }),
    })
    broadcast = started
    if (latest) started.publish(latest)
    // Recarregar a página reabre a mesma sala, e o link enviado continua valendo.
    storage.setItem(ROOM_KEY, roomName)
    change({ ...OFF, sharing: true })
    started.roomId.then(
      (roomId) => whileOpen({ link: linkTo(page, 'watch', roomId) }),
      (error) => {
        console.error('Falha ao abrir a sala', error)
        whileOpen({ notice: 'A sala não abriu. Pare e transmita de novo.' })
      },
    )
  }

  const leave = () => {
    broadcast?.stop()
    broadcast = null
  }

  onChange(state)
  return {
    publish: (view) => {
      latest = view
      broadcast?.publish(view)
    },
    start: () => share(crypto.randomUUID()),
    stop: () => {
      leave()
      storage.removeItem(ROOM_KEY)
      change(OFF)
    },
    resume: () => {
      const openRoom = storage.getItem(ROOM_KEY)
      if (openRoom) share(openRoom)
    },
    leave,
  }
}
