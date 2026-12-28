import '@fontsource/big-shoulders-display/900.css'
import '@fontsource-variable/schibsted-grotesk'
import './match-list'
import './past.css'
import { rememberGame } from '../hub/last-game'
import { eraseMatches, type PastMatch } from '../match-archive'
import { rocket } from '../vendor/datastar-rocket.js'
import { factSheet } from './facts'
import { loadMatches } from './load'
import { GAME_NAMES, recordOf } from './view'

const EMPTY = 'Nenhuma partida por aqui ainda. As que você jogar aparecem nesta página.'
const UNREADABLE =
  'O navegador não deixou abrir as partidas guardadas. Se esta é uma janela anônima, tente numa comum.'

/** O histórico de um jogo: as partidas dele que este navegador guardou. */
rocket('past-matches', {
  mode: 'light',
  props: ({ oneOf }) => ({ game: oneOf('scoundrel', 'regicide') }),
  setup: ({ $$, props, action }) => {
    const { game } = props
    let matches: readonly PastMatch[] = []

    // Voltar ao hub mostra de novo a ficha deste jogo.
    rememberGame(game)
    $$.rows = []
    $$.facts = recordOf(game, [], new Date()).facts
    $$.notice = ''
    $$.erasing = false

    const load = async () => {
      try {
        matches = (await loadMatches()).filter((match) => match.game === game)
        const { rows, facts } = recordOf(game, matches, new Date())
        $$.rows = rows
        $$.facts = facts
        $$.notice = rows.length === 0 ? EMPTY : ''
      } catch (error) {
        console.error('Falha ao ler as partidas', error)
        $$.notice = UNREADABLE
      }
    }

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
  render: ({ html, props: { game } }) => html`
    <main class="past" data-game="${game}">
      <header>
        <a class="past-home" href="#">Open Cards</a>
        <h1>${GAME_NAMES[game]}</h1>
        ${factSheet(html)}
      </header>
      <p role="status" data-attr:hidden="!$$notice" data-text="$$notice"></p>
      <match-list data-attr:rows="$$rows"></match-list>
      <button
        type="button"
        class="erase"
        data-attr:hidden="$$rows.length === 0"
        data-on:click="@eraseAll()"
        data-on:blur="$$erasing = false"
        data-text="${`$$erasing ? 'Toque de novo para apagar todas' : 'Apagar as partidas de ${GAME_NAMES[game]}'`}"
      ></button>
    </main>
  `,
})
