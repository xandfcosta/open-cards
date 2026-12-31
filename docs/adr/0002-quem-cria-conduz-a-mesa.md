# 0002: Conduzir a mesa no navegador de quem a criou

- **Situação:** aceita
- **Data:** 28 de dezembro de 2026

## Contexto

Sem servidor, algum navegador precisa sortear, conferir as jogadas e guardar os segredos: a ordem do baralho e a mão de
cada um. O Trystero liga todos os aparelhos entre si, mas não diz quem tem razão quando eles discordam.

## Decisão

O navegador de quem cria a mesa conduz a partida. Os convidados enviam pedidos, e ele os confere no motor e devolve a cada
um só o que aquela pessoa pode ver. O jogador é reconhecido pela identidade da conexão, e nunca pelo que a mensagem diz.

## Consequências

- Há uma verdade só, e o convidado não recebe segredo nenhum para esconder.
- Se quem conduz fecha a página, todos esperam. A mesa fica guardada no navegador dele e continua quando ele volta.
- Quem conduz consegue ver o baralho pelas ferramentas do navegador. É aceitável num jogo cooperativo entre conhecidos, e
  o README avisa. Num jogo de disputa, esta decisão precisaria ser revista.
- Só uma aba pode conduzir a mesa, e ela precisa reservá-la.
- A conexão de quem conduz é a que mais pesa: toda jogada passa por ela.
- Quem conduz não precisa jogar. É isso que permite o modo sofá, com a mesa numa TV.

## Alternativas descartadas

- **Estado compartilhado do Trystero para a mesa:** a sala inteira o lê, então as mãos ficariam expostas. Ele serve à
  transmissão do Scoundrel, que não leva segredo.
- **Passar a condução a outro jogador quando quem conduz sai:** quem assumisse precisaria receber o baralho e as mãos de
  todos. Por ora, a mesa espera.
