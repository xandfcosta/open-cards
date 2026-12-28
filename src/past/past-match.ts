import '../components/game-screen.css'
import './match-player'
import './past.css'
import { pastMatch } from '../match-archive'
import { rocket } from '../vendor/datastar-rocket.js'
import { openPast } from './open-past'

/** Busca a partida guardada e dá lugar à tela que a mostra. */
rocket('past-match', {
  mode: 'light',
  props: ({ string }) => ({ match: string }),
  setup: ({ $$, props, host }) => {
    $$.notice = ''

    const load = async () => {
      try {
        const match = await pastMatch(props.match)
        if (!match) {
          $$.notice = 'Esta partida não está neste navegador. Ela pode ter sido apagada.'
          return
        }
        openPast(match)
        const player = document.createElement('match-player')
        player.setAttribute('match', JSON.stringify(match))
        host.replaceWith(player)
      } catch (error) {
        console.error('Falha ao abrir a partida guardada', error)
        $$.notice = 'Não foi possível abrir esta partida.'
      }
    }
    void load()
  },
  render: ({ html }) => html`
    <main class="past">
      <header><a class="past-home" href="#">Open Cards</a></header>
      <p role="status" data-text="$$notice"></p>
    </main>
  `,
})
