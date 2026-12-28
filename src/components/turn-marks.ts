import './turn-marks.css'
import { rocket } from '../vendor/datastar-rocket.js'

/** Quantos passos do turno já foram dados. */
rocket('turn-marks', {
  mode: 'light',
  props: ({ number }) => ({ done: number, total: number }),
  render: ({ html, props: { done, total } }) =>
    html`${Array.from({ length: total }, (_, i) =>
      i < done ? html`<i class="done"></i>` : html`<i></i>`,
    )}`,
})
