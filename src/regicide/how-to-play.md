## Objetivo

<!-- only solo -->
Derrube os doze nobres do castelo, um de cada vez: primeiro os valetes, depois as damas e por fim os reis.
<!-- end -->
<!-- only friends both -->
Derrubem juntos os doze nobres do castelo, um de cada vez: primeiro os valetes, depois as damas e por fim os reis. Se um
jogador cair, todos perdem.
<!-- end -->

- [J♠] **Valete** Vida {jackHealth}, ataque {jackAttack}.
- [Q♥] **Dama** Vida {queenHealth}, ataque {queenAttack}.
- [K♣] **Rei** Vida {kingHealth}, ataque {kingAttack}.

## O seu turno

Primeiro, ataque: o valor da carta vira dano, e o naipe ativa um poder. O dano se acumula até o nobre cair.

Se ele continuar de pé, é a vez dele: descarte cartas que somem pelo menos o ataque dele. Quem não consegue perde a
partida.

Quem derruba o nobre não sofre ataque e joga de novo contra o próximo.

## O poder de cada naipe

O nobre é imune ao próprio naipe: a carta causa dano, mas fica sem o poder.

- [6♣] **Paus: golpe** O dano da jogada dobra.
- [6♠] **Espadas: escudo** Diminui o ataque do inimigo no valor da jogada. O efeito se soma e dura até ele cair.
- [6♥] **Copas: cura** Embaralha o descarte e devolve ao fundo da taverna tantas cartas quanto o valor da jogada.
<!-- only solo -->
- [6♦] **Ouros: compra** Compra tantas cartas quanto o valor da jogada, até encher a mão, que tem {soloHand}.
<!-- end -->
<!-- only friends both -->
- [6♦] **Ouros: compra** Compra tantas cartas quanto o valor da jogada. Uma por pessoa, em volta da mesa, pulando quem
  está com a mão cheia.
<!-- end -->

## Jogar cartas juntas

De 2 a {maxComboCards} cartas do mesmo número podem ir juntas, se a soma não passar de {maxComboTotal}. Os valores se
somam, e cada naipe jogado ativa o poder dele com o total.

- [A♣] **Ás** Vale 1. Pode ir sozinho ou junto com uma outra carta qualquer, menos o Coringa.

## O nobre derrubado

Com o dano exato, ele vai para o topo da taverna. Com dano a mais, vai para o descarte. Nos dois casos pode acabar na mão
de alguém, e lá vale o ataque que tinha: {jackAttack}, {queenAttack} ou {kingAttack}.

<!-- only friends both -->
## Entre amigos

A ordem dos jogadores é sorteada a cada partida.

A mão tem no máximo {handOfTwo} cartas em 2 jogadores, {handOfThree} cartas em 3 jogadores, {handOfFour} cartas em 4
jogadores.

Ninguém pode contar quais cartas tem na mão, nem dar pistas sobre elas.

Em vez de atacar, você pode passar a vez, mas ainda sofre o ataque do inimigo. Se todos os outros passaram na última vez
deles, você precisa jogar.

## Com 3 ou 4 jogadores

A taverna ganha Coringas: {jestersOfThree} com 3 jogadores e {jestersOfFour} com 4.

- [Coringa] **Coringa** Jogado sozinho, cancela a imunidade do inimigo e evita o ataque dele. Quem o jogou escolhe de quem
  é a vez.
<!-- end -->

<!-- only solo both -->
## Jogar sozinho

A mão tem no máximo {soloHand} cartas.

Você tem {soloJesters} Coringas fora do baralho. Cada um descarta a sua mão e compra outra cheia, antes de atacar ou de
cobrir um ataque.

Vencer sem usar nenhum vale ouro. Com um, prata. Com os dois, bronze.
<!-- end -->
