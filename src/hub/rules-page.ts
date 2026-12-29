import '../regicide/regicide.css'
import '../scoundrel/scoundrel.css'
import '../components/game-screen.css'
import '../components/table-card'
import { rulesText } from '../components/rules-sheet'
import { linkCopier } from '../copy-link'
import { linkToDetails } from '../past/link'
import { howToPlay as regicideRules } from '../regicide/how-to-play'
import { howToPlay as scoundrelRules } from '../scoundrel/how-to-play'
import { rocket } from '../vendor/datastar-rocket.js'

const PAGES = {
  scoundrel: { name: 'Scoundrel', rules: scoundrelRules },
  regicide: { name: 'Regicide', rules: regicideRules('both') },
}

/** As regras de um jogo num endereço próprio, para ler antes de jogar ou enviar a alguém. */
rocket('rules-page', {
  mode: 'light',
  props: ({ oneOf }) => ({ game: oneOf('scoundrel', 'regicide') }),
  setup: ({ $$, action }) => {
    $$.copy_notice = ''
    const copy = linkCopier((notice) => {
      $$.copy_notice = notice
    })
    action('copyLink', () => copy(location.href))
  },
  render: ({ html, props: { game } }) => html`
    <main class="${`${game} game-screen`}">
      <h1 class="sr-only">${PAGES[game].name}</h1>
      <article class="rules">
        <header>
          <h2>Como jogar ${PAGES[game].name}</h2>
          <a class="button-link primary" href="${linkToDetails(game)}">Jogar</a>
        </header>
        ${rulesText(html, PAGES[game].rules)}
        <div class="share">
          <button type="button" class="quiet" data-on:click="@copyLink()">Copiar o link destas regras</button>
          <p role="status" data-text="$$copy_notice"></p>
        </div>
      </article>
    </main>
  `,
})
