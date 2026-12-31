# 0004: Fazer as telas em Datastar com Rocket, copiados no repositório

- **Situação:** aceita
- **Data:** 28 de dezembro de 2026

## Contexto

As telas precisam reagir a cada jogada, e peças como a carta e a barra de vida servem a mais de um jogo. O Datastar com
Rocket foi pedido desde o início do projeto. Ele costuma receber as atualizações de um servidor, que aqui não existe.

## Decisão

- Cada tela e cada peça comum é um componente Rocket. O próprio navegador atualiza os signals, sem servidor.
- O Datastar 1.0.5, com o Rocket em beta, fica copiado sem alterações em `src/vendor`.
- Regras, views e rede não conhecem o Datastar.

## Consequências

- A versão só muda quando nós a trocamos, o que importa enquanto o Rocket for beta.
- As atualizações, inclusive as de segurança, são manuais. A licença dele também entra no build à parte.
- Trocar de biblioteca custaria refazer as telas, mas não os jogos.
- Há armadilhas próprias: `null` apaga a chave de um signal, nomes de signal não podem ter maiúsculas, e um componente
  dentro de `data-if` para de receber atualizações. As regras estão no CLAUDE.md.

## Alternativas descartadas

Nenhuma outra biblioteca de tela foi comparada na época.
