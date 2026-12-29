import '../components/match-curve'
import '../components/table-card'
import './match-list.css'
import { rocket, type TaggedLiteral } from '../vendor/datastar-rocket.js'
import type { PastRow } from './view'

const row = (html: TaggedLiteral, past: PastRow) => html`
  <li data-game="${past.game}">
    <a href="${past.href}">
      <table-card
        aria-hidden="true"
        suit="${past.cover.suit}"
        rank="${past.cover.rank}"
        art="${past.cover.art}"
        style="${`--light: ${past.cover.light}`}"
      ></table-card>
      <strong>${past.result}</strong>
      <span class="when">${past.when}</span>
      <match-curve values="${JSON.stringify(past.curve)}"></match-curve>
      <span class="who">${past.note}</span>
      <span class="detail">${past.detail}</span>
    </a>
  </li>
`

/** As linhas do histórico. É um componente à parte para ser redesenhado quando elas mudam. */
rocket('match-list', {
  mode: 'light',
  props: ({ json }) => ({ rows: json }),
  render: ({ html, props }) => {
    const rows = props.rows as unknown
    return html`<ul>${Array.isArray(rows) ? rows.map((past: PastRow) => row(html, past)) : ''}</ul>`
  },
})
