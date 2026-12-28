import './regicide.css'
import { inspectMatch } from '../inspection'
import { savedMatches } from '../saved-match'
import { rocket } from '../vendor/datastar-rocket.js'
import { board } from './board'
import { type Command, rulesFor } from './engine'
import { previewAttack } from './preview'
import { seenFrom } from './seat'
import { commandFor, toggleCard } from './selection'
import { toView } from './view'

/** O jogo solo tem um lugar só. */
const SEAT = 0

rocket('regicide-game', {
  mode: 'light',
  setup: ({ $$, action }) => {
    const matches = savedMatches('regicide:solo-match', rulesFor(1))
    let match = matches.open()
    let selected: readonly string[] = []

    const seen = () => seenFrom(SEAT, match.moment.state, match.journal.entries)

    const show = () => {
      $$.view = toView(seen(), selected, {
        attackPreview: previewAttack(match.moment.state, selected),
      })
    }

    const begin = () => {
      inspectMatch(match)
      selected = []
      show()
    }

    const send = (command: Command) => {
      // Só um clique atrasado é recusado: a tela oferece apenas jogadas válidas.
      if (!match.send({ player: SEAT, command }).ok) return
      selected = []
      show()
    }

    action('toggle', (_context, cardId: string) => {
      const { state } = seen()
      if (state.status !== 'playing') return
      selected = toggleCard(state, selected, cardId)
      show()
    })
    action('confirm', () => send(commandFor(match.moment.state, selected)))
    action('flipJester', () => send({ type: 'flip-jester' }))
    action('restart', () => {
      match = matches.restart()
      begin()
    })
    begin()
  },
  render: ({ html }) => html`
    <main class="table">
      <header class="masthead">
        <h1>Regicide</h1>
        <div class="masthead-actions">
          <a class="button-link quiet" href="#">Outros jogos</a>
          <button type="button" class="quiet" data-on:click="@restart()">Nova partida</button>
        </div>
      </header>

      ${board(html, {
        orders: html`
          <button
            type="button"
            class="quiet"
            data-attr:disabled="!$$view.canFlipJester"
            data-on:click="@flipJester()"
          >Trocar a mão (Coringas: <span data-text="$$view.jesters"></span>)</button>
        `,
        ending: html`
          <button type="button" class="primary" data-on:click="@restart()">Jogar de novo</button>
        `,
      })}
    </main>
  `,
})
