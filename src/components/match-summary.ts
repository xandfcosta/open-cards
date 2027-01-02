import './match-curve'
import './match-summary.css'
import { type Foe, type MatchSummary, NO_SUMMARY } from '../match-summary'
import { rocket, type TaggedLiteral } from '../vendor/datastar-rocket.js'
import { drawSuit } from './table-card'

const foe = (html: TaggedLiteral, { rank, suit, light, name, fallen }: Foe) => html`
  <li
    class="${fallen ? 'fallen' : 'standing'}"
    style="${`--light: ${light}`}"
    aria-label="${`${name}, ${fallen ? 'derrotado' : 'de pé'}`}"
  ><b>${rank}</b>${drawSuit(html, suit)}</li>
`

const course = (html: TaggedLiteral, summary: MatchSummary) => html`
  <figure>
    <figcaption><strong>${summary.curveName}</strong> ${summary.curveEnd}</figcaption>
    <div class="course">
      <span>${summary.curveTop}</span>
      <match-curve values="${JSON.stringify(summary.curve)}"></match-curve>
      <span>0</span>
    </div>
  </figure>
`

/** Os números e a curva de uma partida encerrada. Sem partida, não ocupa lugar. */
rocket('match-summary', {
  mode: 'light',
  props: ({ json }) => ({ summary: json }),
  render: ({ html, props }) => {
    const summary = { ...NO_SUMMARY, ...(props.summary as Partial<MatchSummary> | null) }
    return html`
      ${summary.foes.length > 0 ? html`<ol class="foes">${summary.foes.map((each) => foe(html, each))}</ol>` : ''}
      ${summary.curve.length > 1 ? course(html, summary) : ''}
      ${
        summary.facts.length > 0
          ? html`<dl>${summary.facts.map(
              ({ name, value }) => html`<div><dt>${name}</dt><dd>${value}</dd></div>`,
            )}</dl>`
          : ''
      }
    `
  },
})
