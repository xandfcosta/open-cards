import './card-pile.css'
import { rocket } from '../vendor/datastar-rocket.js'
import { drawArtwork } from './artwork'

const CARDS_PER_LAYER = 7
const MAX_LAYERS = 6

/** Monte de cartas viradas, mais baixo a cada carta que sai. Sem `back`, só marca o lugar. */
rocket('card-pile', {
  mode: 'light',
  props: ({ number, string }) => ({ count: number, label: string, back: string }),
  render: ({ html, props: { count, label, back } }) => {
    const layers = back ? Math.min(MAX_LAYERS, Math.ceil(count / CARDS_PER_LAYER)) : 0
    return html`
      <div class="stack">${Array.from({ length: layers }, () => html`<i class="reverse">${drawArtwork(html, back)}</i>`)}</div>
      <p><b>${count}</b> <span class="sr-only">${label}</span></p>
    `
  },
})
