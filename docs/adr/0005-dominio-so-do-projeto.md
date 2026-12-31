# 0005: Publicar num domínio só deste projeto

- **Situação:** aceita
- **Data:** 29 de dezembro de 2026

## Contexto

As partidas e o aplicativo instalado ficam no navegador, que os separa por domínio, e não por pasta. O primeiro endereço,
`xandfcosta.github.io/open-cards/`, dividia o domínio com outros projetos da mesma conta.

## Decisão

Publicar em https://open-cards.github.io/, pelo repositório `Open-Cards/open-cards.github.io`. Quando um commit da `main`
passa na verificação, o código dele é gravado lá, e aquele repositório gera e publica o site.

## Consequências

- Nenhum outro projeto lê, mistura ou apaga os dados dos jogadores.
- A organização não pode hospedar outro site: ele ficaria no mesmo domínio.
- Mudar de endereço deixaria para trás as partidas guardadas e o aplicativo instalado.
- São dois repositórios. A ligação entre eles é uma chave de deploy, que só alcança o de publicação e só é usada pela
  `main`.
- O site só tem produção. Uma branch se testa pelo Tailscale.

## Alternativas descartadas

- **Continuar no domínio da conta pessoal:** os dados seguiriam misturados.
- **O repositório de publicação buscar a `main` de hora em hora:** foi feito primeiro e não pedia chave nenhuma. O site
  demorava a mudar, e o GitHub desliga o agendamento depois de 60 dias sem commits.
