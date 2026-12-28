import { seededRandom } from '../cards'
import { rocket } from '../vendor/datastar-rocket.js'
import { board } from './board'
import {
  applyCommand,
  type Command,
  type FightMode,
  type GameState,
  newGame,
} from './engine'
import { setupSharing, sharingPanel } from './sharing'
import { describeEvents, toView } from './view'

const WELCOME = 'Atravesse a masmorra inteira sem perder toda a vida.'

const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0

rocket('scoundrel-game', {
  mode: 'light',
  setup: ({ $$, action, cleanup }) => {
    let state: GameState
    const sharing = setupSharing({ $$, action, cleanup })

    const show = (message: string) => {
      const view = toView(state, message)
      $$.view = view
      sharing.publish(view)
    }

    const restart = () => {
      state = newGame(seededRandom(randomSeed()))
      show(WELCOME)
    }

    const send = (command: Command) => {
      const result = applyCommand(state, command)
      // Só um clique atrasado chega aqui: a tela oferece apenas jogadas válidas.
      if (!result.ok) return
      state = result.state
      show(describeEvents(result.events))
    }

    action('take', (_context, cardId: string, fight: FightMode) =>
      send({ type: 'take', cardId, fight }),
    )
    action('avoid', () => send({ type: 'avoid' }))
    action('restart', restart)
    restart()
    sharing.resume()
  },
  render: ({ html }) => html`
    <main class="table">
      <header class="masthead">
        <h1>Scoundrel</h1>
        <div class="masthead-actions">
          <button
            type="button"
            class="quiet"
            data-show="!$$sharing"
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
