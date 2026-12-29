import './qr-code.css'
import { rocket } from '../vendor/datastar-rocket.js'
import { qrShape } from './qr-shape'

/** Um endereço para a câmera de outro aparelho ler. `label` diz a um leitor de tela o que ele abre. */
rocket('qr-code', {
  mode: 'light',
  renderOnPropChange: false,
  props: ({ string }) => ({ link: string, label: string }),
  onFirstRender: ({ host, props, observeProps }) => {
    const draw = () => {
      if (!props.link) return
      const { size, path } = qrShape(props.link)
      host.querySelector('svg')?.setAttribute('viewBox', `0 0 ${size} ${size}`)
      host.querySelector('path')?.setAttribute('d', path)
    }
    observeProps(draw, 'link')
    draw()
  },
  render: ({ html, props: { label } }) => html`
    <svg role="img" aria-label="${label}"><path /></svg>
  `,
})
