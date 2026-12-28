import './life-bar.css'
import { rocket } from '../vendor/datastar-rocket.js'

export interface LifeBarElement extends HTMLElement {
  value: number
  max: number
  /** Quanto a jogada em vista tiraria (negativo) ou daria (positivo). */
  preview: number
}

/** Barra de vida, com o rastro do que acabou de ser perdido. */
rocket('life-bar', {
  mode: 'light',
  props: ({ number }) => ({ value: number, max: number.default(20), preview: number }),
  setup: ({ host, props, observeProps }) => {
    const measure = () => {
      const { value, max, preview } = props
      host.style.setProperty('--value', String(value / max))
      host.style.setProperty(
        '--preview-start',
        `${(Math.min(value, value + preview) / max) * 100}%`,
      )
      host.style.setProperty('--preview-size', String(Math.abs(preview) / max))
      host.style.setProperty('--tick', `${100 / max}%`)
      host.dataset.preview = preview === 0 ? 'none' : preview < 0 ? 'loss' : 'gain'
    }
    observeProps(measure)
    measure()
  },
  render: ({ html, props: { value, max } }) => html`
    <div class="heart">
      <svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 43C10 32 2 24 2 14A11.5 11.5 0 0 1 24 9.5 11.5 11.5 0 0 1 46 14c0 10-8 18-22 29z" /></svg>
      <b>${value}</b><span class="sr-only">de ${max}</span>
    </div>
    <div class="track" aria-hidden="true"><i class="lost"></i><i class="left"></i><i class="preview"></i></div>
  `,
})
