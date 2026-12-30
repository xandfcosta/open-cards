import '../components/copy-link'
import '../components/local-access-help'
import '../components/qr-code'
import { findPart } from '../components/game-screen'
import { menuIcon } from '../components/menu-icon'
import { canConnect, followNetwork } from '../net/host-room'
import { startBroadcast } from '../net/mirror'
import type {
  InferProps,
  PropDefs,
  SetupContext,
  TaggedLiteral,
} from '../vendor/datastar-rocket.js'
import { createSharing, type Sharing } from './sharing'

type PanelContext = Pick<
  SetupContext<InferProps<PropDefs>>,
  '$$' | 'action' | 'cleanup' | 'host'
>

/** Liga a transmissão aos signals e às ações que `sharingPanel` usa. */
export const setupSharing = ({
  $$,
  action,
  cleanup,
  host,
}: PanelContext): Pick<Sharing, 'publish' | 'resume'> => {
  const sharing = createSharing({
    open: startBroadcast,
    canConnect,
    isOnline: () => navigator.onLine,
    storage: sessionStorage,
    page: location.href,
    onChange: (state) => {
      $$.sharing = state.sharing
      $$.link = state.link
      $$.viewers = state.viewers
      $$.share_notice = state.notice
      $$.share_blocked = state.blocked
    },
  })
  action('share', () => sharing.start())
  action('unshare', () => sharing.stop())
  const sheet = () => findPart<HTMLDialogElement>(host, '.qr-sheet')
  action('openQr', () => sheet().showModal())
  action('closeQr', () => sheet().close())
  cleanup(followNetwork(sharing.followNetwork))
  cleanup(() => sharing.leave())
  return sharing
}

/** O código abre numa janela própria: dentro do menu ele empurraria os outros botões. */
const qrSheet = (html: TaggedLiteral) => html`
  <dialog class="menu qr-sheet" aria-label="QR code da transmissão">
    <qr-code label="QR code do link para assistir" data-attr:link="$$link"></qr-code>
    <div>
      <p>Aponte a câmera de outro celular para assistir por lá.</p>
      <button type="button" class="primary" data-on:click="@closeQr()">Voltar</button>
    </div>
  </dialog>
`

export const sharingPanel = (html: TaggedLiteral) => html`
  <section class="sharing" aria-label="Transmissão" data-show="$$sharing">
    <p>Assistindo agora: <strong data-text="$$viewers"></strong></p>
    <copy-link
      data-attr:link="$$link"
      data-attr:label="$$link ? 'Copiar link' : 'Abrindo a sala…'"
    ></copy-link>
    <button
      type="button"
      class="quiet"
      data-attr:disabled="!$$link"
      data-on:click="@openQr()"
    >${menuIcon(html, 'qr')}<span>QR code</span></button>
    <button type="button" class="quiet" data-on:click="@unshare()">${menuIcon(html, 'stop')}<span>Parar de transmitir</span></button>
    ${qrSheet(html)}
  </section>
  <p role="status" data-show="$$share_notice" data-text="$$share_notice"></p>
  <local-access-help data-attr:blocked="$$share_blocked"></local-access-help>
`
