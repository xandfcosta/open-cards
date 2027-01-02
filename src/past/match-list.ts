import '../components/match-curve'
import '../components/table-card'
import './match-list.css'
import { menuIcon } from '../components/menu-icon'
import { pastMatch } from '../match-archive'
import { rocket, type TaggedLiteral } from '../vendor/datastar-rocket.js'
import { openShareSheet } from './share-match'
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
    <button
      type="button"
      hidden="${!past.shareable}"
      title="Compartilhar"
      aria-label="${`Compartilhar: ${past.result}, ${past.when}`}"
      data-id="${past.id}"
      data-on:click="@share(el.dataset.id)"
    >${menuIcon(html, 'share')}</button>
  </li>
`

/** As linhas do histórico. É um componente à parte para ser redesenhado quando elas mudam. */
rocket('match-list', {
  mode: 'light',
  props: ({ json }) => ({ rows: json }),
  setup: ({ $$, action }) => {
    $$.failed = ''
    action('share', async (_context, id: string) => {
      $$.failed = ''
      try {
        const match = await pastMatch(id)
        if (match) openShareSheet(match)
        else $$.failed = 'Esta partida não está mais neste navegador.'
      } catch (error) {
        console.error('Falha ao abrir a partida para compartilhar', error)
        $$.failed =
          'Não deu para abrir esta partida. Recarregue a página e tente de novo.'
      }
    })
  },
  render: ({ html, props }) => {
    const rows = props.rows as unknown
    return html`
      <p role="alert" data-attr:hidden="!$$failed" data-text="$$failed"></p>
      <ul>${Array.isArray(rows) ? rows.map((past: PastRow) => row(html, past)) : ''}</ul>
    `
  },
})
