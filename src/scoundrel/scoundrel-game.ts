import { inspectMatch } from '../inspection'
import { savedMatches } from '../saved-match'
import { rocket } from '../vendor/datastar-rocket.js'
import { board } from './board'
import { type Command, type FightMode, rules } from './engine'
import { setupSharing, sharingPanel } from './sharing-panel'
import { toBroadcast, toView } from './view'

rocket('scoundrel-game', {
  mode: 'light',
  setup: ({ $$, action, cleanup }) => {
    const matches = savedMatches('scoundrel:match', rules)
    let match = matches.open()
    const sharing = setupSharing({ $$, action, cleanup })

    const show = () => {
      const view = toView(match.moment, match.journal)
      $$.view = view
      sharing.publish(toBroadcast(view, match.journal))
    }

    const begin = () => {
      inspectMatch(match)
      show()
    }

    const send = (command: Command) => {
      // Só um clique atrasado é recusado: a tela oferece apenas jogadas válidas.
      if (match.send(command).ok) show()
    }

    action('take', (_context, cardId: string, fight: FightMode) =>
      send({ type: 'take', cardId, fight }),
    )
    action('avoid', () => send({ type: 'avoid' }))
    action('restart', () => {
      match = matches.restart()
      begin()
    })
    begin()
    sharing.resume()
  },
  render: ({ html }) => html`
    <main class="table">
      <header class="masthead">
        <h1>Scoundrel</h1>
        <div class="masthead-actions">
          <a class="button-link quiet" href="#">Outros jogos</a>
          <button
            type="button"
            class="quiet"
            data-attr:disabled="$$sharing"
            data-on:click="@share()"
          >Transmitir</button>
          <button type="button" class="quiet" data-on:click="@restart()">Nova partida</button>
        </div>
      </header>

      ${sharingPanel(html)}

      ${board(html, 'player')}
    </main>
  `,
})
