## Objetivo

Atravesse a masmorra inteira, carta por carta, sem perder toda a vida. Você começa com {maxHealth}, que também é o
máximo.

## Cada sala

A sala tem {roomSize} cartas. Enfrente {cardsPerTurn}, na ordem que quiser. A que sobrar continua na mesa, e a próxima
sala se completa em volta dela.

Antes de enfrentar a primeira carta, você pode evitar a sala. As cartas dela vão para o fundo da masmorra. Não dá para
evitar duas salas seguidas.

## As cartas

- [J♠] **Monstros, de paus e espadas** Com as mãos nuas, você perde o valor inteiro do monstro em vida. O J vale 11, a Q
  12, o K 13 e o Ás 14.
- [5♦] **Armas, de ouros** A arma desconta o valor dela do dano. Com esta, um monstro 11 tira 6 de vida. Pegar outra arma
  descarta a anterior.
- [7♥] **Poções, de copas** Devolvem o próprio valor em vida, sem passar de {maxHealth}. Só a primeira de cada sala cura;
  a segunda é desperdiçada.

## A arma se desgasta

Uma arma nova enfrenta qualquer monstro. Depois disso, ela só serve contra um monstro mais fraco que o último que matou.

- [6♣] **Depois de matar um 6** A arma só alcança monstros de 5 para baixo. Contra os outros, restam as mãos nuas, que não
  desgastam a arma.

## Fim e pontos

Quem sai vivo marca a vida que restou. Se terminar com {maxHealth} e a última carta for uma poção, soma também o valor
dela.

Quem morre fica com pontos negativos: a soma dos monstros que ainda estavam no monte da masmorra.
