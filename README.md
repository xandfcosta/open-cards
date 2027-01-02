# Open Cards

Um hub de jogos de cartas no navegador, feito para testar até onde vai o **multiplayer sem servidor
próprio**. Os aparelhos dos jogadores se conectam direto uns aos outros, e o site é só um conjunto de
arquivos estáticos.

**Jogue em https://open-cards.github.io/**

## Jogos

| Jogo | Jogadores | Entre aparelhos |
|---|---|---|
| **Scoundrel** | 1 | transmite a partida ao vivo para quem abrir o link |
| **Regicide** | 1 | – |
| **Regicide com amigos** | 2 a 4 | cooperativo, por link de convite ou QR code: cada um no seu aparelho, ou a mesa numa TV e as cartas no celular |

## Como funciona sem servidor

1. Quem cria a mesa recebe um link com a identidade da sala.
2. Quem abre o link encontra a mesa por servidores públicos, que servem só para os aparelhos se acharem.
3. A partir daí, a conexão é direta, por WebRTC.

A partida roda no navegador de quem criou a mesa. Os outros enviam pedidos, como jogar uma carta, e
recebem só o que podem ver: durante a partida, a mão alheia e a ordem do baralho não saem daquele navegador.

Cada partida é guardada como uma sequência de **eventos**, e o estado é refeito a partir deles. É isso que
permite recarregar a página sem perder a partida, ver o histórico de jogadas e rever partidas passadas na mesma
mesa. Elas ficam só no navegador de cada um. Entre amigos, a partida completa vai a todos quando termina.

### Como aplicativo

O site pode ser instalado no celular e no computador, pelo botão “Instalar” do hub. Depois da primeira visita ele
abre sem internet, e dá para jogar sozinho. Mesas e transmissões continuam precisando dela.

### Limites

- Se quem criou a mesa fechar a página, os outros esperam até a pessoa voltar. Se outro jogador sair, um bot joga
  no lugar dele até ele voltar.
- Quem criou a mesa consegue ver o baralho pelas ferramentas do navegador. Jogue com quem você confia.
- Algumas redes bloqueiam a conexão direta. Não há servidor de retransmissão (TURN) para contornar isso.
- No Android, o navegador precisa da permissão de rede local (“Dispositivos próximos”) para falar com aparelhos do mesmo
  Wi-Fi. Quando a conexão falha, o jogo oferece pedi-la.

## Stack

| Peça | Uso |
|---|---|
| [TypeScript](https://www.typescriptlang.org/) | regras dos jogos, telas e rede |
| [Vite](https://vite.dev/) | desenvolvimento e build |
| [Datastar](https://data-star.dev/) com Rocket (beta) | telas reativas em componentes web |
| [Trystero](https://github.com/dmotz/trystero) | conexão entre navegadores por WebRTC, com relays Nostr públicos para o encontro |
| [uqr](https://github.com/unjs/uqr) | QR code do convite, desenhado no navegador: o link dá acesso à sala e não vai a nenhum serviço |
| [Vitest](https://vitest.dev/) | testes das regras, dos eventos e do que cada jogador pode ver |
| [Biome](https://biomejs.dev/) | formatação e lint |
| GitHub Actions | verificação da `main` e dos pull requests |
| [open-cards.github.io](https://github.com/Open-Cards/open-cards.github.io) | publicação da `main` no GitHub Pages, num domínio só deste projeto |

## Desenvolvimento

Requer Node.js 26 e pnpm 12.

```sh
pnpm install
pnpm dev            # http://localhost:5173
pnpm verify         # lint, tipos, testes e build
```

O aplicativo instalável só existe no build. Para testá-lo em outro aparelho, rode `pnpm build`, `pnpm preview` e
`pnpm preview:tailscale`.

O WebRTC do Trystero exige HTTPS ou localhost. Para testar em outro aparelho, com o
[Tailscale](https://tailscale.com/) instalado nos dois, rode `pnpm dev:tailscale` junto com o `pnpm dev`.

A organização do código e as regras do projeto estão em [CLAUDE.md](CLAUDE.md), o vocabulário, em
[CONTEXT.md](CONTEXT.md), e o porquê das decisões de arquitetura, em [docs/adr](docs/adr/README.md).

## Créditos

Scoundrel foi criado por Zach Gage e Kurt Bieg. Regicide foi criado por Paul Abrahams, Luke Badger e Andy Richdale, e
é publicado pela Badgers from Mars. Este é um projeto de estudo, sem vínculo com eles.

## Licença

Copyright (C) 2026 xandfcosta. O código está sob a [GNU AGPL 3.0](LICENSE), sem garantia nenhuma. Você pode usar,
mudar e distribuir. Quem distribui uma versão modificada, ou a oferece pela rede, precisa abrir o código dela sob a
mesma licença.

O que é de terceiros mantém a própria licença:

- o Datastar, em `src/vendor`: [MIT](src/vendor/datastar-LICENSE.txt)
- o Trystero e o uqr: MIT
- o jsQR, que lê o código das imagens: Apache 2.0
- as fontes Big Shoulders Display e Schibsted Grotesk: OFL 1.1

No site publicado, os textos completos estão em [licenses.txt](https://open-cards.github.io/licenses.txt) e
[datastar-LICENSE.txt](https://open-cards.github.io/datastar-LICENSE.txt).
