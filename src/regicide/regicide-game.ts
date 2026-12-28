import './regicide.css'
import { historyPanel } from '../history'
import { inspectMatch } from '../inspection'
import { type Match, startNewMatch } from '../journal'
import { rocket } from '../vendor/datastar-rocket.js'
import {
  type Command,
  type GameEvent,
  type GameState,
  type Move,
  rulesFor,
} from './engine'
import { previewAttack } from './preview'
import { seenFrom } from './seat'
import { commandFor, toggleCard } from './selection'
import { toView } from './view'

/** O jogo solo tem um lugar só. */
const SEAT = 0

rocket('regicide-game', {
  mode: 'light',
  setup: ({ $$, action }) => {
    let match: Match<GameState, Move, GameEvent>
    let selected: readonly string[] = []

    const seen = () => seenFrom(SEAT, match.moment.state, match.journal.entries)

    const show = () => {
      $$.view = toView(seen(), selected, previewAttack(match.moment.state, selected))
    }

    const restart = () => {
      match = startNewMatch(rulesFor(1))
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
    action('restart', restart)
    restart()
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

      <ol class="castle" aria-label="Inimigos do castelo">
        <template data-for="mark in $$view.castle">
          <li data-attr:data-progress="mark.progress" data-text="mark.rank"></li>
        </template>
      </ol>

      <section class="enemy" aria-label="Inimigo">
        <playing-card
          data-attr:suit="$$view.enemy.card.suit"
          data-attr:rank="$$view.enemy.card.rank"
          data-attr:value="$$view.enemy.card.value"
        ></playing-card>
        <div class="enemy-stats">
          <p>
            <strong data-text="$$view.enemy.healthLeft"></strong>
            de <span data-text="$$view.enemy.health"></span> de vida
          </p>
          <div class="life" aria-hidden="true">
            <span data-style:width="($$view.enemy.healthLeft / $$view.enemy.health) * 100 + '%'"></span>
          </div>
          <p><strong data-text="$$view.enemy.attack"></strong> de ataque</p>
          <p data-text="$$view.enemy.immunity"></p>
          <div class="played" aria-label="Cartas jogadas contra ele">
            <template data-for="card in $$view.table">
              <playing-card
                data-attr:suit="card.suit"
                data-attr:rank="card.rank"
                data-attr:value="card.value"
              ></playing-card>
            </template>
          </div>
        </div>
      </section>

      <p class="message" role="status" data-text="$$view.message"></p>

      <section class="hand" aria-label="Sua mão">
        <template data-for="card in $$view.hand">
          <button
            type="button"
            class="hand-card"
            data-attr:aria-label="card.name"
            data-attr:aria-pressed="card.selected ? 'true' : 'false'"
            data-attr:disabled="$$view.status !== 'playing'"
            data-on:click="@toggle(card.id)"
          >
            <playing-card
              data-attr:suit="card.suit"
              data-attr:rank="card.rank"
              data-attr:value="card.value"
            ></playing-card>
          </button>
        </template>
      </section>

      <section class="orders" data-show="$$view.status === 'playing'">
        <p role="status" data-text="$$view.preview || $$view.hint"></p>
        <button
          type="button"
          class="primary"
          data-attr:disabled="!$$view.canConfirm"
          data-on:click="@confirm()"
          data-text="$$view.confirmLabel"
        ></button>
        <button
          type="button"
          class="quiet"
          data-attr:disabled="!$$view.canFlipJester"
          data-on:click="@flipJester()"
        >Trocar a mão (Coringas: <span data-text="$$view.jesters"></span>)</button>
      </section>

      <section class="ending" data-show="$$view.status !== 'playing'">
        <p data-text="$$view.ending"></p>
        <button type="button" class="primary" data-on:click="@restart()">Jogar de novo</button>
      </section>

      <section class="piles">
        <p><strong data-text="$$view.tavernCount"></strong> na taverna</p>
        <p><strong data-text="$$view.discardCount"></strong> no descarte</p>
      </section>

      ${historyPanel(html)}
    </main>
  `,
})
