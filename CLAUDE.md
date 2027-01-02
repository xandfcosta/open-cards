# web-game-multiplayer-base

Jogos de cartas no navegador, jogados entre aparelhos **sem servidor nosso**. Os navegadores se
conectam direto por WebRTC, com o Trystero; servidores públicos servem só para eles se encontrarem.

**Estado atual:** Scoundrel para 1 jogador, com transmissão ao vivo por link. Regicide sozinho ou numa
mesa de 2 a 4 jogadores, que roda no navegador de quem a criou. No modo sofá, esse navegador é uma TV que
mostra a mesa sem jogar, e cada celular mostra só a mão e as ações.

## Organização

| Lugar | Contém | Não pode usar |
|---|---|---|
| `src/<jogo>/engine.ts` | regras do jogo: comando → estado novo e eventos | tela, rede, relógio, sorteio próprio |
| `src/regicide/seat.ts` | o que cada jogador pode saber da partida | texto, tela, rede |
| `src/regicide/request.ts` | a entrada dos pedidos que chegam pela rede | regra do jogo, tela |
| `src/<jogo>/view.ts` | o que a tela mostra, calculado dos eventos e do estado | tela, rede |
| `src/components` | peças Rocket que servem a qualquer jogo: carta, barra de vida, placa de ataque e vida, monte, marcas do turno, QR code, botão de copiar link, ajuda quando a conexão direta falha, ícones dos menus | regra ou texto de um jogo |
| `src/components/card-mat.ts` | as cartas sobre qualquer mesa: lugar, viagem, golpe e tremor | regra ou view de um jogo |
| `src/components/card-table.ts` | o ciclo de qualquer mesa: ligar a view, a pausa, a explicação, o tamanho e a saída | regra, gesto ou texto de um jogo |
| `src/components/game-screen.ts` | o que há em volta da mesa: menu, som, tela cheia e fim | regra ou texto de um jogo |
| `src/<jogo>/card-help.ts` | o que cada carta faz agora, a partir da view | dado que o jogador não vê |
| `src/<jogo>/how-to-play.md` | as regras em texto; o formato está em `src/components/read-rules.ts` | número do motor escrito à mão: use `{nome}` |
| `src/<jogo>/how-to-play.ts` | os números do motor e as cartas que o texto das regras cita | dado da partida |
| `src/effects` | som, faíscas, arraste, explicação das cartas, sequências de animação e troca de tela | um jogo específico |
| `src/scoundrel/dungeon-table.ts` | a mesa do Scoundrel, igual para quem joga e para quem assiste | o motor, a rede |
| `src/regicide/castle-table.ts` | a mesa do Regicide, igual no solo e entre amigos; no modo sofá, dividida entre a TV e o celular | o motor, a rede |
| `src/<jogo>/stage.ts` | o lugar de cada carta do jogo e o gesto de cada fato | decidir qualquer coisa |
| `src/<jogo>/*-game.ts` | componente do Rocket: liga a partida à tela | regra do jogo |
| `src/journal.ts` | diário da partida, comum aos jogos | um jogo específico |
| `src/regicide/table.ts` | a mesa: quem está sentado, a partida e o que cada um recebe | tela, rede |
| `src/regicide/table-screen.ts` | o que a tela de cada um mostra depois de cada atualização da mesa: partida, cartas escolhidas e avisos | rede, Datastar |
| `src/regicide/bot.ts` | o que joga no lugar de quem saiu, só com o que essa pessoa veria | a partida completa, tela, rede |
| `src/regicide/absences.ts` | o relógio da mesa: quando dar alguém como ausente e quando o bot joga | regra do jogo, tela, rede |
| `src/regicide/table-session.ts` | a sessão da mesa: reservar, abrir a sala, jogar, sair e encerrar, para quem a conduz e para os convidados | regra do jogo, tela, rede direta: ela recebe a sala de fora |
| `src/regicide/browser-tables.ts` | a sessão ligada à rede e ao armazenamento de verdade | decidir qualquer coisa |
| `src/scoundrel/sharing.ts` | a transmissão: abrir, reabrir e encerrar a sala | tela |
| `src/saved-match.ts` | a partida atual, guardada no navegador de quem a conduz | um jogo específico, tela |
| `src/match-archive.ts` | as partidas passadas, no IndexedDB deste navegador | um jogo específico, tela |
| `src/short-journal.ts` | a partida em poucos bytes, para caber numa imagem; `src/bits.ts` grava e lê os números | as regras do jogo: só os fatos gravados |
| `src/<jogo>/short-match.ts` | quantos bits cada fato do jogo ocupa; tipo novo de fato vai no fim | regra do jogo, tela |
| `src/<jogo>/past-game.ts` | o que se vê de uma partida passada, refeita do diário | tela, rede |
| `src/<jogo>/summary.ts` | as estatísticas e a curva de uma partida encerrada, sem nome de ninguém; o formato está em `src/match-summary.ts` | tela, rede |
| `src/past` | os números e as linhas do histórico de cada jogo, e a tela que revê uma partida | regra do jogo |
| `src/past/shared-match.ts` | a partida em bytes para compartilhar, e a que chega conferida antes de abrir | tela |
| `src/past/match-image.ts` | o cartaz da partida, com o código dela | regra ou texto de um jogo |
| `src/image-code.ts` | gravar e ler um código numa imagem | o que os bytes querem dizer |
| `src/hub` | o catálogo: a barra do topo, o jogo em destaque, as fileiras, a página de cada jogo e as regras dele | regra do jogo |
| `src/app` | o site como aplicativo: guardar para abrir sem internet, instalar e trocar de versão | um jogo específico |
| `offline-files.ts` | no build, a lista de arquivos e a versão que o service worker guarda | – |
| `src/net` | conexão entre navegadores | regra do jogo |
| `e2e` | os fluxos que jogam pela tela, com um navegador por jogador | regra copiada do motor: importe |
| `src/vendor` | Datastar 1.0.5 com Rocket beta, cópia oficial | não edite |

## Regras

**Motor**
- É função pura: a sorte entra por `random`, e o estado nunca é alterado no lugar.
- Comando inválido é recusado com o motivo, e não lança erro. O motor confere tudo, inclusive de quem
  é a vez: a tela e a rede não são confiáveis.
- O tipo do evento diz o que aconteceu, no particípio: `enemy-defeated`, não `defeat-enemy`.
- Regra ambígua no manual vira comentário com a interpretação escolhida. Não está clara no código nem
  no manual: pergunte.

**Escrita e leitura** (CQRS)
- Escrita: o motor recebe um comando e responde com eventos ou recusa. Acontece num navegador só.
- Leitura: tela, espectador e histórico saem dos eventos, cada um com o que pode ver. Leitura não decide nada.
- Fica nisso: sem fila, barramento ou banco separado.

**Eventos**
- O estado é a soma dos eventos. Só `evolve` o muda, e ele não decide nada: sem regra, sorteio ou relógio.
- O evento é o fato completo: diz quais cartas foram compradas, e não só quantas. `replay` refaz a
  partida sem as regras, então mudar uma regra não altera partidas antigas.
- O diário guarda eventos, e nunca o estado nem o comando. Evento gravado não muda.
- O evento completo revela o baralho e as mãos. Até o fim da partida, o diário não sai do navegador de quem a
  conduz. No Regicide, depois do fim ele vai a cada jogador da mesa, para que todos possam revê-la.
- Mudou o formato de um evento? Aumente `FORMAT` em `saved-match.ts`: a partida atual no formato antigo é
  ignorada. As passadas somem da lista, então converta-as em `match-archive.ts` na mesma mudança.

**O que cada um pode ver**
- Pela rede só passa o que quem recebe pode ver. Esconder na tela não basta: ordem do baralho, mão
  alheia e semente não são enviadas.
- Durante a partida, evento completo não é enviado a ninguém. No Regicide, só o resultado de `seenFrom` pode ir
  a um jogador: quem não comprou sabe quantas cartas saíram, e não quais.
- Quem conduz a mesa sem estar sentado (`NOBODY`) é a tela do modo sofá. Ela tem a partida inteira na memória,
  como todo navegador que conduz, mas só desenha o que `seenFrom(NOBODY)` devolve: a mão de ninguém.
- Rever uma partida sem fim mostra só a própria mão, mesmo a quem conduz a mesa.
- No Scoundrel, a view leva em `moves` os fatos que se veem na mesa, para quem assiste também ver as
  cartas andarem. `game-started` fica de fora, porque revela o baralho.
- Partida compartilhada por imagem já acabou e vai sem nomes. Quem a abre só assiste: nada é guardado.
- Evento novo que revele segredo entra no filtro de `seat.ts` e no teste de sigilo.
- No Regicide, pedido da rede só chega ao motor por `answerRequest`. O jogador é o dono da conexão, e nunca
  quem a mensagem diz ser. A recusa volta com o motivo.
- O que chega pela rede é entrada não confiável: valide antes de usar, e nunca o ponha dentro de uma
  expressão do Datastar.

**Tela**
- A conta fica em função pura com teste, em `view.ts`; o componente só desenha e envia comandos.
- A prévia de uma jogada vem do próprio motor e só existe no solo: ela precisa da partida completa.
- A view não tem `null`: nos signals do Datastar, ele remove a chave. Vale para os fatos em `moves`: a
  carta do motor vira a da tela, porque o Coringa tem naipe `null`.
- Signal usa `snake_case`: o HTML passa nome de atributo para minúsculas, e `camelCase` ligaria outro
  signal sem avisar. Os campos dentro de `$$view` são tipos do TypeScript e seguem em `camelCase`.
- Botão que perde a função fica no lugar, desativado. Se sumisse, outro iria para baixo do cursor.
- A explicação de uma carta usa os números do motor ou da view. Regra copiada em texto fica diferente dela.
- O que falhou aparece ao lado de quem pediu, em português e dizendo o que fazer.

**Componentes e animação**
- O que serve a mais de um jogo é componente Rocket em `src/components`: recebe propriedades, avisa por
  evento e não conhece regra.
- A ação de um componente não pode ter o nome de um evento que ele emite: `@avoid` ouvido no elemento
  chamaria a ação dele mesmo, em laço.
- `observeProps` roda dentro do efeito de quem passou a propriedade. O que ele lê precisa ficar entre
  `startPeeking` e `stopPeeking`, ou o efeito pode se repetir sem fim.
- Carta parada não tem perspectiva e fica em pixel inteiro: senão aparece uma emenda nela.
- Não ponha componente dentro de `data-if`: ele para de receber atualizações.
- Só se anima `transform`, `opacity`, `translate`, `scale` e `rotate`. O resto refaz layout ou pintura a cada quadro.
- A posição das coisas é medida com a mesa parada, e nunca no meio de uma animação.
- Camada `position: fixed` não fica dentro de algo que se move: ela passaria a ter o tamanho dele.
- A animação conta o que já aconteceu e nunca segura a próxima jogada. View transition trava os toques,
  então só serve para trocar de tela.
- Em aba escondida o relógio das animações para. Som que precisa chamar alguém de volta não espera por ele.
- Respeite `prefers-reduced-motion`: ele tira o movimento, e não a espera que deixa ver a última jogada.
- `src/styles.css` fica em `@layer base`, para nunca vencer o CSS de um jogo.

**Rede**
- O WebRTC do Trystero exige HTTPS ou localhost. Para outro aparelho, use `pnpm dev:tailscale`.
- No Android, o navegador só fala com o mesmo Wi-Fi com permissão, e o WebRTC falha sem pedi-la. Quem abre o pedido é
  `local-access.ts`, com uma chamada a um endereço local. Pelo Tailscale o pedido não abre: prove em produção.
- Só o dono da sala escreve o estado dela. O convidado ignora atualização que não venha dele.
- Mensagem do Trystero sem `target` vai para a sala inteira. O que é de um jogador sai sempre com destino.
- Cada aparelho atualiza quando a pessoa quer, então dois podem se falar em versões diferentes. Mudou o que vai aos
  convidados de um jeito que a versão anterior não lê, inclusive um evento? Aumente o formato em `message-format.ts`.
- Uma aba só conduz a mesa (a sessão a reserva): duas seriam duas partidas na mesma sala. Sair da mesa solta a reserva.
- Quem conduz a mesa e quem a lidera podem ser pessoas diferentes: no modo sofá, um celular começa e recomeça.
- Quem está presente é quem responde ao pulso (`pulse.ts`), e não quem a conexão diz: celular bloqueado a mantém
  aberta. Todo jogador mostra a ligação dele no card.
- O caminho e o tempo no card são da ligação daquele jogador com quem conduz a mesa, que a mede e a conta a todos os
  sentados, sem endereço nenhum. Vai em mensagem própria, que a versão anterior ignora. O navegador esconde
  endereços: `connection.ts` só diz “LAN” ou “Internet” quando dá para concluir.
- Cair não é sair: o lugar só passa a um bot depois de um tempo, e volta à pessoa assim que ela reaparece.
- Recarregar a página não pode invalidar um link já enviado nem acabar com a partida.

**Aplicativo**
- O service worker guarda uma versão inteira ou nenhuma, e responde sempre por ela: nunca há arquivos de duas.
- A versão nova só entra quando a pessoa aceita, no hub, ou quando ela fecha o jogo em todas as abas. Partida em
  andamento não é interrompida.
- Ele só existe no build, e em outra porta: um service worker na porta do `pnpm dev` serviria o jogo antigo.
- Arquivo novo em `public/` entra sozinho na lista. Endereço no manifesto é sempre relativo.
- `navigator.onLine` só serve para explicar a falta de internet: `true` não garante que ela exista.

## Idioma

**Identificador em inglês, texto que uma pessoa lê em português.**

- **Inglês:** variável, função, tipo, campo, arquivo, tipo de evento, chave gravada, rota, id, classe
  CSS e signal.
- **Português:** tela, mensagem de erro, comentário, descrição de teste, documentação e commit.

Comentário explica o porquê, e não repete o que o código diz.

## Comandos

```sh
pnpm dev            # http://localhost:5173
pnpm dev:tailscale  # publica o anterior em HTTPS, só na rede Tailscale
pnpm preview:tailscale  # publica o build do `pnpm preview`, para testar o aplicativo instalado
pnpm check          # Biome e tipos; aviso também reprova
pnpm fix            # corrige o que o Biome sabe corrigir
pnpm test           # regras, diário e views
pnpm verify         # check, testes e build
pnpm e2e            # joga no Chromium: os dois jogos, a mesa com três pessoas, o modo sofá e o hub (2 minutos)
```

## Trabalho

- **Rode `pnpm verify` antes de qualquer merge na `main`.** Falhou, não mergeia.
- Regra de jogo nasce com teste. Diário também se testa refazendo partidas aleatórias inteiras.
- Mudança de tela ou de rede se prova no navegador: rode `pnpm e2e` e confira as fotos do que mudou. Os estados se
  comparam pelo diário (`window.inspection`, só em desenvolvimento). Fluxo que serve para sempre entra em `e2e`.
- O `pnpm e2e` fica fora do `verify` e da CI: a mesa depende de servidores públicos de encontro. Ele usa o Chromium do
  sistema, ou o de `CHROMIUM_PATH`.
- Todo commit na `main` vai ao ar depois de passar na verificação: um passo grava o código dele no arquivo `published`
  de `Open-Cards/open-cards.github.io`, e aquele repositório gera e publica o site em https://open-cards.github.io/. A
  gravação usa uma chave de deploy que só alcança aquele repositório, num ambiente que só aceita a `main`.
- O domínio é só deste projeto, porque o navegador guarda os dados por domínio.
- Nenhum endereço pode partir da raiz (`/`): o site tem de funcionar em qualquer pasta.
- Dependência nova precisa de motivo e de licença compatível com a AGPL 3.0, que é a do projeto. O build junta os avisos
  dos pacotes em `licenses.txt`. O que for copiado para `src/vendor` leva a licença ao lado e entra no build à parte.
- Decisão cara de reverter ganha uma ADR em `docs/adr`, com o motivo e o que foi descartado. Leia a do assunto antes de
  propor o contrário. A regra que sai dela fica aqui.
- Diga o que não foi testado.
