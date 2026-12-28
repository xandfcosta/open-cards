import './card-tip.css'
import { rocket } from '../vendor/datastar-rocket.js'

/** O que uma carta faz agora, em frases curtas. Cada jogo escreve as suas. */
export interface CardHelp {
  readonly title: string
  readonly lines: readonly string[]
}

export interface CardTipElement extends HTMLElement {
  heading: string
  lines: readonly string[]
}

/** O painel que explica uma carta. Quem decide quando e onde ele aparece é `setupCardHelp`. */
rocket('card-tip', {
  mode: 'light',
  props: ({ string, array }) => ({ heading: string, lines: array(string) }),
  render: ({ html, props: { heading, lines } }) => html`
    <strong>${heading}</strong>
    ${lines.map((line) => html`<p>${line}</p>`)}
  `,
})
