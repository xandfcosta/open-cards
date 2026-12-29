import '@fontsource/big-shoulders-display/900.css'
import '@fontsource-variable/schibsted-grotesk'
import '../past/match-list'
import './hub.css'
import { eraseMatches, type PastMatch } from '../match-archive'
import { factSheet } from '../past/facts'
import { loadMatches } from '../past/load'
import { GAME_NAMES, recordOf } from '../past/view'
import { rocket } from '../vendor/datastar-rocket.js'
import { followLink, loadGames } from './games'
import { rememberGame } from './last-game'
import { coverOf, playLink } from './pieces'
import type { GameEntry } from './view'

const EMPTY = 'As partidas que você jogar aparecem aqui, e dá para rever cada jogada.'
const UNREADABLE =
  'O navegador não deixou abrir as partidas guardadas. Se esta é uma janela anônima, tente numa comum.'

const gameOf = (id: GameEntry['id']): GameEntry => {
  const game = loadGames().find((entry) => entry.id === id)
  if (!game) throw new Error(`O catálogo não tem ${id}`)
  return game
}

/** A página de um jogo: como começar, os números de quem joga aqui e as partidas dele. */
rocket('game-details', {
  mode: 'light',
  props: ({ oneOf }) => ({ game: oneOf('scoundrel', 'regicide') }),
  setup: ({ $$, props, action }) => {
    const game = gameOf(props.game)
    let matches: readonly PastMatch[] = []

    // Voltar ao hub encontra este jogo em destaque.
    rememberGame(game.id)
    $$.rows = []
    $$.facts = recordOf(game.id, [], new Date()).facts
    $$.notice = ''
    $$.erasing = false
    $$.confirming = ''

    const load = async () => {
      try {
        matches = (await loadMatches()).filter((match) => match.game === game.id)
        const { rows, facts } = recordOf(game.id, matches, new Date())
        $$.rows = rows
        $$.facts = facts
        $$.notice = rows.length === 0 ? EMPTY : ''
      } catch (error) {
        console.error('Falha ao ler as partidas', error)
        $$.notice = UNREADABLE
      }
    }

    action('follow', (_context, _id: string, index: number) => followLink(game, index))
    // Não há como desfazer, então pede um segundo clique.
    action('eraseAll', async () => {
      if (!$$.erasing) {
        $$.erasing = true
        return
      }
      $$.erasing = false
      try {
        await eraseMatches(matches)
        await load()
      } catch (error) {
        console.error('Falha ao apagar as partidas', error)
        $$.notice = 'As partidas não foram apagadas. Recarregue a página e tente de novo.'
      }
    })
    void load()
  },
  render: ({ html, props }) => {
    const game = gameOf(props.game)
    const name = GAME_NAMES[game.id]
    return html`
      <main class="catalog details" data-game="${game.id}">
        <div class="intro">
          <div class="scene">${coverOf(html, game)}</div>
          <a class="back" href="#">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 4l-8 8 8 8" /></svg>
            Todos os jogos
          </a>
          <section class="about">
            <h1>${name}</h1>
            <p><strong>${game.players}.</strong> ${game.progress}</p>
            <div class="game-links">${game.links.map((_link, index) => playLink(html, game, index))}</div>
            <p>${game.pitch}</p>
            ${factSheet(html)}
            <a class="rules-link" href="${game.rules}">Como jogar</a>
            <p class="credit">${game.credit}</p>
          </section>
        </div>
        <section class="shelf">
          <h2>Suas partidas</h2>
          <p role="status" data-attr:hidden="!$$notice" data-text="$$notice"></p>
          <match-list data-attr:rows="$$rows"></match-list>
          <button
            type="button"
            class="erase"
            data-attr:hidden="$$rows.length === 0"
            data-on:click="@eraseAll()"
            data-on:blur="$$erasing = false"
            data-text="${`$$erasing ? 'Toque de novo para apagar todas' : 'Apagar as partidas de ${name}'`}"
          ></button>
        </section>
      </main>
    `
  },
})
