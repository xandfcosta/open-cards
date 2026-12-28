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
          <span>Derrote os doze nobres do castelo. Por enquanto, para 1 jogador.</span>
        </a>
      </nav>
    </main>
  `,
})
