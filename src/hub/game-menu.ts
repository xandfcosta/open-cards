import '@fontsource/big-shoulders-display/900.css'
import '@fontsource-variable/schibsted-grotesk'
import '../past/match-list'
import './hub.css'
import { loadMatches } from '../past/load'
import { GAME_NAMES, recentRows } from '../past/view'
import { rocket, type TaggedLiteral } from '../vendor/datastar-rocket.js'
import { followLink, loadGames } from './games'
import { lastGame } from './last-game'
import {
  coverOf,
  NO_MATCHES,
  playIcon,
  playLink,
  progressBar,
  UNREADABLE_MATCHES,
} from './pieces'
import { MATCHES_LINK, showSection } from './sections'
import { topBar } from './top-bar'
import { firstChoice, type GameEntry } from './view'

const feature = (html: TaggedLiteral, game: GameEntry) => html`
  <section class="hero" data-game="${game.id}">
    <div class="scene">${coverOf(html, game)}</div>
    <div class="about">
      <h2>${GAME_NAMES[game.id]}</h2>
      <p>${game.progress || game.pitch}</p>
      <div class="game-links">
        ${playLink(html, game, 0)}
        ${game.links[1]?.confirm ? playLink(html, game, 1) : ''}
        <a class="other" href="${game.details}">Detalhes</a>
      </div>
    </div>
  </section>
`

/** Um jogo pela metade: a cena leva direto à partida. */
const unfinished = (html: TaggedLiteral, game: GameEntry) => html`
  <a
    class="tile"
    data-game="${game.id}"
    href="${game.links[0]?.href ?? game.details}"
    data-on:click="${`@follow('${game.id}', 0)`}"
  >
    <span class="still">${coverOf(html, game)}${playIcon(html)}${progressBar(html, game.links[0])}</span>
    <b>${GAME_NAMES[game.id]}</b>
    <span>${game.progress}</span>
  </a>
`

const poster = (html: TaggedLiteral, game: GameEntry) => html`
  <a class="poster" data-game="${game.id}" href="${game.details}">
    ${coverOf(html, game)}
    <b>${GAME_NAMES[game.id]}</b>
    <span>${game.players}</span>
  </a>
`

/** O hub é um catálogo: um jogo em destaque e fileiras com o resto. */
rocket('game-menu', {
  mode: 'light',
  setup: ({ $$, action }) => {
    const games = loadGames()
    $$.rows = []
    $$.notice = ''
    $$.confirming = ''
    action('follow', (_context, id: GameEntry['id'], index: number) => {
      const game = games.find((entry) => entry.id === id)
      if (game) followLink(game, index)
    })
    loadMatches()
      .then((matches) => {
        $$.rows = recentRows(matches, new Date())
        if (matches.length === 0) $$.notice = NO_MATCHES
      })
      .catch((error) => {
        console.error('Falha ao ler as partidas', error)
        $$.notice = UNREADABLE_MATCHES
      })
      // A lista chega depois da tela, e só com ela a página tem altura para rolar até lá.
      .then(() => {
        if (location.hash === MATCHES_LINK) requestAnimationFrame(showSection)
      })
  },
  render: ({ html }) => {
    const games = loadGames()
    const featured = firstChoice(games, lastGame())
    const others = games.filter((game) => game !== featured && game.progress !== '')
    return html`
      <main class="catalog">
        ${topBar(html, html`<h1><a href="#">Open Cards</a></h1>`)}
        ${featured ? feature(html, featured) : ''}
        <section class="shelf" hidden="${others.length === 0}">
          <h2>Continue jogando</h2>
          <div class="lane">${others.map((game) => unfinished(html, game))}</div>
        </section>
        <section class="shelf" id="games">
          <h2>Jogos</h2>
          <div class="lane">${games.map((game) => poster(html, game))}</div>
        </section>
        <section class="shelf" id="matches">
          <h2>Partidas recentes</h2>
          <p role="status" data-attr:hidden="!$$notice" data-text="$$notice"></p>
          <match-list data-attr:rows="$$rows"></match-list>
        </section>
        <footer class="credits">
          <h2>Créditos</h2>
          ${games.map(({ credit }) => html`<p>${credit}</p>`)}
          <p>O Open Cards é um projeto de estudo, sem vínculo com os criadores dos jogos.</p>
        </footer>
      </main>
    `
  },
})
