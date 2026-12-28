import '@fontsource/big-shoulders-display/900.css'
import '@fontsource-variable/schibsted-grotesk'
import './hub.css'
import type { PastMatch } from '../match-archive'
import { factSheet } from '../past/facts'
import { loadMatches } from '../past/load'
import { recordOf } from '../past/view'
import { soloMatches } from '../regicide/solo-matches'
import { loadTable } from '../regicide/table-session'
import { scoundrelMatches } from '../scoundrel/matches'
import { rocket } from '../vendor/datastar-rocket.js'
import { regicideCover, scoundrelCover } from './covers'
import { lastGame, rememberGame } from './last-game'
import { firstChoice, type GameEntry, toHub } from './view'

const restartMatch: Record<GameEntry['id'], () => unknown> = {
  scoundrel: () => scoundrelMatches().restart(),
  regicide: () => soloMatches().restart(),
}

rocket('game-menu', {
  mode: 'light',
  setup: ({ $$, action }) => {
    const games = toHub({
      scoundrel: scoundrelMatches().saved()?.state ?? null,
      regicide: soloMatches().saved()?.state ?? null,
      table: loadTable() !== null,
    })

    let matches: readonly PastMatch[] = []

    const showFacts = () => {
      $$.facts = recordOf($$.game.id, matches, new Date()).facts
    }

    const choose = (game: GameEntry | undefined) => {
      if (!game) return
      rememberGame(game.id)
      $$.game = game
      showFacts()
    }

    action('choose', (_context, id: GameEntry['id']) =>
      choose(games.find((game) => game.id === id)),
    )
    // Roda antes de o link abrir o jogo, que então encontra a partida nova.
    action('follow', (_context, index: number) => {
      const game: GameEntry = $$.game
      if (game.links[index]?.restarts) restartMatch[game.id]()
    })
    choose(firstChoice(games, lastGame()))
    loadMatches()
      .then((loaded) => {
        matches = loaded
        showFacts()
      })
      .catch((error) => console.error('Falha ao ler as partidas', error))
  },
  render: ({ html }) => html`
    <main class="marquee" data-attr:data-game="$$game.id">
      <div class="covers" aria-hidden="true">
        ${scoundrelCover(html)}
        ${regicideCover(html)}
      </div>
      <h1>Open Cards</h1>
      <nav class="titles" aria-label="Jogos">
        <button
          type="button"
          data-attr:aria-pressed="$$game.id === 'scoundrel' ? 'true' : 'false'"
          data-on:click="@choose('scoundrel')"
        >Scoundrel</button>
        <button
          type="button"
          data-attr:aria-pressed="$$game.id === 'regicide' ? 'true' : 'false'"
          data-on:click="@choose('regicide')"
        >Regicide</button>
      </nav>
      <section class="chosen" aria-live="polite">
        <p>
          <strong data-text="$$game.players + '.'"></strong>
          <span data-text="$$game.pitch"></span>
          <span data-text="$$game.progress"></span>
        </p>
        <div class="chosen-links">
          <a
            class="lead"
            data-attr:href="$$game.links[0].href"
            data-text="$$game.links[0].label"
            data-on:click="@follow(0)"
          ></a>
          <a
            data-attr:hidden="!$$game.links[1]"
            data-attr:href="$$game.links[1]?.href ?? ''"
            data-text="$$game.links[1]?.label ?? ''"
            data-on:click="@follow(1)"
          ></a>
        </div>
        ${factSheet(html)}
        <nav class="more-links" aria-label="Mais">
          <a data-attr:href="$$game.rules">Como jogar</a>
          <a data-attr:href="$$game.matches">Suas partidas</a>
        </nav>
      </section>
    </main>
  `,
})
