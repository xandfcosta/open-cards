import './match-curve.css'
import { rocket } from '../vendor/datastar-rocket.js'

/** O tamanho do desenho, igual ao `viewBox`. */
const WIDTH = 100
const HEIGHT = 40
/** Espaço para o traço não ser cortado em cima nem embaixo. */
const MARGIN = 2

const pointsOf = (values: readonly number[]): string =>
  values
    .map((value, index) => {
      const x = (index / Math.max(1, values.length - 1)) * WIDTH
      const y = HEIGHT - MARGIN - value * (HEIGHT - 2 * MARGIN)
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' L')

/** A curva de uma partida: um valor de 0 a 1 por jogada. A cor vem de `--glow`. */
rocket('match-curve', {
  mode: 'light',
  renderOnPropChange: false,
  props: ({ array, number }) => ({ values: array(number) }),
  // O navegador reclama de um `d` que ainda não recebeu o valor, então ele entra depois.
  onFirstRender: ({ host, props, observeProps }) => {
    const draw = () => {
      const points = pointsOf(props.values)
      if (!points) return
      host.querySelector('.line')?.setAttribute('d', `M${points}`)
      host
        .querySelector('.area')
        ?.setAttribute('d', `M0,${HEIGHT} L${points} L${WIDTH},${HEIGHT}z`)
    }
    observeProps(draw, 'values')
    draw()
  },
  render: ({ html }) => html`
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <path class="area" /><path class="line" />
    </svg>
  `,
})
