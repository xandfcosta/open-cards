# 0003: Guardar a partida como eventos e separar escrita de leitura

- **Situação:** aceita
- **Data:** 28 de dezembro de 2026

## Contexto

A mesma partida precisa sobreviver a uma recarga da página, aparecer diferente para cada pessoa, ter histórico e poder ser
revista depois. Nos testes, também é preciso comparar o que dois navegadores viram.

## Decisão

- O estado é a soma dos eventos. O motor recebe um comando e responde com eventos ou com uma recusa.
- Cada evento traz o fato completo: quais cartas foram compradas, e não só quantas.
- A tela, o histórico e o espectador são leituras dos eventos, cada uma com o que pode ver, e não decidem nada (CQRS).
- Fica nisso: sem fila, barramento ou banco separado.

## Consequências

- Refazer uma partida não usa regra nem sorteio, então mudar uma regra não altera partidas antigas.
- Recarregar, ver o histórico e rever partidas passadas usam os mesmos dados.
- O diário revela o baralho e as mãos. Durante a partida, ele não sai do navegador de quem a conduz.
- Evento gravado não muda. Mudar o formato de um pede uma versão nova e a conversão das partidas guardadas.
- Todo evento novo precisa passar pelo filtro do que cada lugar pode saber.

## Alternativas descartadas

- **Guardar só o estado atual:** não dá histórico nem permite rever a partida.
- **Guardar a semente e os comandos:** foi feito primeiro e ocupava menos. Refazer a partida era decidir tudo de novo com
  as regras do momento, e mudar uma regra mudaria o passado.
