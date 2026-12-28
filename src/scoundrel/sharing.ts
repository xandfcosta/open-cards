import { canConnect } from '../net/host-room'
import { type Broadcast, startBroadcast } from '../net/mirror'
import { linkTo } from '../net/room-link'
import type {
  InferProps,
  PropDefs,
  SetupContext,
  TaggedLiteral,
} from '../vendor/datastar-rocket.js'
import type { BroadcastView } from './view'

const ROOM_KEY = 'scoundrel:room'

type SharingContext = Pick<
  SetupContext<InferProps<PropDefs>>,
  '$$' | 'action' | 'cleanup'
>

export interface Sharing {
  /** Guarda a foto atual e a envia, se houver transmissão. */
  publish(view: BroadcastView): void
  /** Reabre a sala que estava no ar antes de a página recarregar. */
  resume(): void
}

/** Liga a transmissão ao componente do jogo; `sharingPanel` desenha os controles. */
export const setupSharing = ({ $$, action, cleanup }: SharingContext): Sharing => {
  let latest: BroadcastView | null = null
  let broadcast: Broadcast | null = null

  const resetSignals = () => {
    $$.sharing = false
    $$.link = ''
    $$.viewers = 0
    $$.share_notice = ''
  }

  const share = async (roomName: string) => {
    if (!canConnect()) {
      $$.share_notice = 'Para transmitir, abra o jogo por HTTPS ou localhost.'
      return
    }
    const started = startBroadcast(roomName, {
      onViewers: (count) => {
        $$.viewers = count
      },
      onUnreachable: () => {
        $$.share_notice = 'Sem acesso aos servidores de encontro. Verifique a internet.'
      },
    })
    broadcast = started
    if (latest) started.publish(latest)
    // Recarregar a página reabre a mesma sala, e o link enviado continua valendo.
    sessionStorage.setItem(ROOM_KEY, roomName)
    resetSignals()
    $$.sharing = true
    const roomId = await started.roomId
    if (broadcast === started) $$.link = linkTo(location.href, 'watch', roomId)
  }

  const unshare = () => {
    broadcast?.stop()
    broadcast = null
    sessionStorage.removeItem(ROOM_KEY)
    resetSignals()
  }

  resetSignals()
  action('share', () => share(crypto.randomUUID()))
  action('unshare', unshare)
  action('copyLink', async () => {
    await navigator.clipboard.writeText($$.link)
    $$.share_notice = 'Link copiado.'
  })
  cleanup(() => broadcast?.stop())

  return {
    publish: (view) => {
      latest = view
      broadcast?.publish(view)
    },
    resume: () => {
      const openRoom = sessionStorage.getItem(ROOM_KEY)
      if (openRoom) void share(openRoom)
    },
  }
}

export const sharingPanel = (html: TaggedLiteral) => html`
  <section class="sharing" aria-label="Transmissão" data-show="$$sharing">
    <label>
      Link para assistir
      <input readonly data-attr:value="$$link" placeholder="Abrindo a sala…" />
    </label>
    <button
      type="button"
      class="primary"
      data-attr:disabled="!$$link"
      data-on:click="@copyLink()"
    >Copiar link</button>
    <button type="button" class="quiet" data-on:click="@unshare()">Parar</button>
    <p>Assistindo agora: <strong data-text="$$viewers"></strong></p>
  </section>
  <p role="status" data-show="$$share_notice" data-text="$$share_notice"></p>
`
