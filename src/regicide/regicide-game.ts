import './castle-table'
import './regicide.css'
import '../past/share-match'
import {
  deviceControls,
  endingScreen,
  giveUpButton,
  helpHint,
  otherGamesLink,
  setupGameScreen,
  unsavedNotice,
} from '../components/game-screen'
import { menuIcon } from '../components/menu-icon'
import { rulesButton, rulesSheet } from '../components/rules-sheet'
import { historyPanel } from '../history'
import { inspectMatch } from '../inspection'
import { linkToMatch } from '../past/link'
import { rocket } from '../vendor/datastar-rocket.js'
import type { Command } from './engine'
import { howToPlay } from './how-to-play'
import { previewAttack } from './preview'
import { seenFrom } from './seat'
import { commandFor, toggleCard } from './selection'
import { soloMatches } from './solo-matches'
import { regicideSummary } from './summary'
import { toView } from './view'

/** O jogo solo tem um lugar só. */
const SEAT = 0

rocket('regicide-game', {
  mode: 'light',
  setup: ({ $$, action, cleanup, host }) => {
    const matches = soloMatches()
    let match = matches.open()
    let selected: readonly string[] = []
    const screen = setupGameScreen({ $$, action, cleanup, host })

    const seen = () => seenFrom(SEAT, match.moment.state, match.journal)

    const show = () => {
      $$.view = toView(seen(), selected, {
        forecast: previewAttack(match.moment.state, selected),
      })
      const { journal } = match
      if (match.moment.state.status !== 'playing')
        screen.summarize(regicideSummary(journal), {
          game: 'regicide',
          players: [],
          seat: SEAT,
          journal,
        })
    }

    const begin = () => {
      inspectMatch(match)
      $$.past_link = linkToMatch(match.journal.id)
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
    action('restart', () =>
      screen.renew(() => {
        match = matches.restart()
        begin()
      }),
    )
    begin()
  },
  render: ({ html }) => html`
    <main class="regicide game-screen">
      <h1 class="sr-only">Regicide</h1>
      <castle-table
        class="full-table"
        solo
        data-attr:view="$$view"
        data-attr:paused="$$paused"
        data-on:toggle="@toggle(evt.detail.cardId)"
        data-on:confirm="@confirm()"
        data-on:aside="@flipJester()"
        data-on:menu="@openMenu()"
        data-on:over="@end()"
      ></castle-table>

      ${endingScreen(
        html,
        html`<div class="actions">
          <button type="button" class="primary" data-on:click="@restart()">Jogar de novo</button>
          <a class="button-link quiet" data-attr:href="$$past_link">Rever</a>
          <share-match data-attr:match="$$finished"></share-match>
          <a class="button-link quiet" href="#">Outros jogos</a>
        </div>`,
      )}

      <dialog class="menu" aria-label="Pausa" data-on:close="@unpause()">
        <h2>Pausa</h2>
        <button type="button" class="primary" data-on:click="@closeMenu()">${menuIcon(html, 'resume')}<span>Continuar</span></button>
        ${rulesButton(html)}
        ${deviceControls(html)}
        ${giveUpButton(html, '@restart()')}
        ${otherGamesLink(html)}
        ${helpHint(html)}
        ${historyPanel(html)}
      </dialog>
      ${unsavedNotice(html)}
      ${rulesSheet(html, howToPlay('solo'))}
    </main>
  `,
})
