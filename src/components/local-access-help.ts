import './local-access-help.css'
import { askLocalAccess, followLocalAccess, type LocalAccess } from '../net/local-access'
import { rocket } from '../vendor/datastar-rocket.js'

const PERMISSION = '“Dispositivos próximos”'

const CHECK_BOTH = `Confira nas configurações dos dois celulares se o navegador tem a permissão ${PERMISSION}, ou tente outra rede.`

const HELP: Record<LocalAccess, string> = {
  ask: 'O celular pode estar impedindo o navegador de falar com os aparelhos do mesmo Wi-Fi. Toque no botão e aceite o que ele pedir.',
  denied: `O navegador está sem permissão para falar com os aparelhos do mesmo Wi-Fi. Libere a rede local nas permissões deste site e, nas configurações do celular, permita ${PERMISSION} para o navegador.`,
  granted: CHECK_BOTH,
  unknown: CHECK_BOTH,
  elsewhere: `Se o outro aparelho for Android, confira nas configurações dele se o navegador tem a permissão ${PERMISSION}. Se não for isso, tente outra rede.`,
}

/**
 * O que fazer quando a conexão direta falha: pede a permissão da rede local ou diz onde ela fica.
 * Aparece com `blocked`, e recarrega a página para conectar de novo.
 */
rocket('local-access-help', {
  mode: 'light',
  renderOnPropChange: false,
  props: ({ bool }) => ({ blocked: bool }),
  setup: ({ $$, props, action, observeProps, cleanup }) => {
    let stop = () => {}
    let asked = false
    $$.shown = false
    $$.access = 'unknown'
    $$.text = ''

    const retry = () => location.reload()
    const show = (access: LocalAccess) => {
      if (asked && access === 'granted') return retry()
      $$.access = access
      $$.text = HELP[access]
      $$.shown = true
    }
    const follow = () => {
      stop()
      $$.shown = false
      stop = props.blocked ? followLocalAccess(show) : () => {}
    }
    observeProps(follow)
    follow()
    cleanup(() => stop())
    action('ask', () => {
      asked = true
      askLocalAccess()
    })
    action('retry', retry)
  },
  render: ({ html }) => html`
    <div data-attr:hidden="!$$shown">
      <p role="status" data-text="$$text"></p>
      <button
        type="button"
        class="primary"
        data-attr:hidden="$$access !== 'ask'"
        data-on:click="@ask()"
      >Permitir conexão pelo Wi-Fi</button>
      <button
        type="button"
        class="quiet"
        data-attr:hidden="$$access === 'ask' || $$access === 'elsewhere'"
        data-on:click="@retry()"
      >Tentar de novo</button>
    </div>
  `,
})
