import { rocket } from './vendor/datastar-rocket.js'

rocket('game-menu', {
  mode: 'light',
  render: ({ html }) => html`
    <main class="table">
      <h1>Escolha um jogo</h1>
      <nav class="menu" aria-label="Jogos">
        <a class="menu-item" href="#scoundrel">
          <strong>Scoundrel</strong>
          <span>Atravesse a masmorra com 20 de vida. Dá para transmitir a partida.</span>
        </a>
        <a class="menu-item" href="#regicide">
          <strong>Regicide</strong>
          <span>Derrote sozinho os doze nobres do castelo.</span>
        </a>
        <a class="menu-item" href="#regicide-table">
          <strong>Regicide com amigos</strong>
          <span>De 2 a 4 jogadores contra o castelo, cada um no seu aparelho.</span>
        </a>
      </nav>
    </main>
  `,
})
