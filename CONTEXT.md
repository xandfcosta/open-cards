# Vocabulário

Os termos do projeto, com um sentido só cada. Use estes no código, na tela e nas issues.

- **Comando** (`command`): o que um jogador tenta fazer, no imperativo, como `play`. Pode ser recusado,
  e a recusa não deixa rastro.
- **Pedido** (`request`): uma mensagem que chegou de outro navegador e ainda não foi conferida. Se tiver o
  formato certo e vier de quem está na mesa, vira um comando.
- **Evento** (`event`): algo que aconteceu na partida, no particípio, como `enemy-defeated`. É um fato:
  não se recusa, não muda e não some. O motor recebe um comando e responde com eventos ou com uma recusa.
- **Jogada** (`step`): um comando aceito e todos os eventos que ele causou. A número 0 é a preparação.
- **Diário** (`journal`): os eventos de uma partida, separados por jogada. Basta para refazê-la inteira, e
  revela tudo, inclusive o baralho e as mãos.
- **Partida passada** (`past match`): uma partida guardada neste navegador, terminada ou não. Revê-la é refazer a
  mesa de cada jogada a partir do diário.
- **Lugar** (`seat`): a posição de um jogador na mesa, a partir de 0. O que ele vê é a partida vista do lugar.
- **Histórico** (`history`): o que aconteceu em cada jogada, em texto, como um lugar ou um espectador pode ver.
- **Desistência** (`game-abandoned`): largar a partida no meio, que vale como derrota. Na mesa, só quem a conduz
  desiste, e vale por todos. A partida em que ninguém jogou não conta.
- **Mesa** (`table`): as pessoas sentadas e a partida delas. Roda no navegador de quem a criou, que a conduz (`host`).
- **Convidado** (`guest`): quem entrou pelo link. Só mostra o que recebe e envia pedidos.
