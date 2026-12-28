import { linkCopier } from '../copy-link'
import { canConnect } from '../net/host-room'
import { startBroadcast } from '../net/mirror'
import type {
  InferProps,
  PropDefs,
  SetupContext,
  TaggedLiteral,
} from '../vendor/datastar-rocket.js'
import { createSharing, type Sharing } from './sharing'

type PanelContext = Pick<SetupContext<InferProps<PropDefs>>, '$$' | 'action' | 'cleanup'>

/** Liga a transmissão aos signals e às ações que `sharingPanel` usa. */
export const setupSharing = ({
  $$,
  action,
  cleanup,
}: PanelContext): Pick<Sharing, 'publish' | 'resume'> => {
  $$.copy_notice = ''
  const copy = linkCopier((notice) => {
    $$.copy_notice = notice
  })
  const sharing = createSharing({
    open: startBroadcast,
    canConnect,
    storage: sessionStorage,
    page: location.href,
    onChange: (state) => {
      $$.sharing = state.sharing
      $$.link = state.link
      $$.viewers = state.viewers
      $$.share_notice = state.notice
    },
  })
  action('share', () => sharing.start())
  action('unshare', () => sharing.stop())
  action('copyLink', () => copy($$.link))
  cleanup(() => sharing.leave())
  return sharing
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
    <p role="status" data-show="$$copy_notice" data-text="$$copy_notice"></p>
    <p>Assistindo agora: <strong data-text="$$viewers"></strong></p>
  </section>
  <p role="status" data-show="$$share_notice" data-text="$$share_notice"></p>
`
