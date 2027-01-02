import './dungeon-table'
import './scoundrel.css'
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
import type { Command, FightMode } from './engine'
import { howToPlay } from './how-to-play'
import { scoundrelMatches } from './matches'
import { setupSharing, sharingPanel } from './sharing-panel'
import { toView } from './view'

rocket('scoundrel-game', {
  mode: 'light',
  setup: ({ $$, action, cleanup, host }) => {
    const matches = scoundrelMatches()
    let match = matches.open()
    const sharing = setupSharing({ $$, action, cleanup, host })

    const screen = setupGameScreen({ $$, action, cleanup, host })

    const show = () => {
      const view = toView(match.moment, match.journal)
      $$.view = view
      if (view.status !== 'playing')
        screen.summarize(view.summary, {
          game: 'scoundrel',
          players: [],
          seat: 0,
          journal: match.journal,
        })
      sharing.publish(view)
    }

    const begin = () => {
      inspectMatch(match)
      $$.past_link = linkToMatch(match.journal.id)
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
    action('restart', () =>
      screen.renew(() => {
        match = matches.restart()
        begin()
      }),
    )
    begin()
    sharing.resume()
  },
  render: ({ html }) => html`
    <main class="scoundrel game-screen">
      <h1 class="sr-only">Scoundrel</h1>
      <dungeon-table
        class="full-table"
        playable
        data-attr:view="$$view"
        data-attr:paused="$$paused"
        data-on:take="@take(evt.detail.cardId, evt.detail.fight)"
        data-on:avoid="@avoid()"
        data-on:menu="@openMenu()"
        data-on:over="@end()"
      ></dungeon-table>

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
        <button
          type="button"
          class="quiet"
          data-attr:disabled="$$sharing"
          data-on:click="@share()"
        >${menuIcon(html, 'broadcast')}<span>Transmitir</span></button>
        ${sharingPanel(html)}
        ${giveUpButton(html, '@restart()')}
        ${otherGamesLink(html)}
        ${helpHint(html)}
        ${historyPanel(html)}
      </dialog>
      ${unsavedNotice(html)}
      ${rulesSheet(html, howToPlay)}
    </main>
  `,
})
