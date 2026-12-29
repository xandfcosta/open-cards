import './copy-link.css'
import { linkCopier } from '../copy-link'
import { rocket } from '../vendor/datastar-rocket.js'
import { menuIcon } from './menu-icon'

/**
 * Botão que copia um endereço e avisa nele mesmo que copiou. O endereço só aparece se o navegador
 * não deixar copiar, para a pessoa fazer isso à mão. Sem `link`, espera desativado.
 */
rocket('copy-link', {
  mode: 'light',
  renderOnPropChange: false,
  props: ({ string }) => ({ link: string, label: string.default('Copiar link') }),
  setup: ({ $$, props, action, observeProps }) => {
    const follow = () => {
      $$.link = props.link
      $$.label = props.label
    }
    observeProps(follow)
    follow()
    $$.state = 'ready'
    const copy = linkCopier((state) => {
      $$.state = state
    })
    action('copy', () => copy(props.link))
  },
  render: ({ html }) => html`
    <button
      type="button"
      class="quiet"
      data-attr:disabled="!$$link"
      data-class:copied="$$state === 'copied'"
      data-on:click="@copy()"
    >
      ${menuIcon(html, 'link')}
      <span data-text="$$state === 'copied' ? 'Link copiado ✓' : $$label"></span>
    </button>
    <span class="sr-only" role="status" data-text="$$state === 'copied' ? 'Link copiado' : ''"></span>
    <label data-attr:hidden="$$state !== 'failed'">
      O navegador não deixou copiar. Selecione o link e copie à mão.
      <input readonly data-attr:value="$$link" data-on:focus="el.select()" />
    </label>
  `,
})
