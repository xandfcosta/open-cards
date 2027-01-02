# 0006: Compartilhar uma partida dentro de uma imagem

- **Situação:** aceita
- **Data:** 1º de janeiro de 2027

## Contexto

Quem termina uma partida quer mandá-la a outra pessoa, que a revê jogada por jogada. Não há servidor nosso para guardá-la, e
os dados ficam no navegador de quem jogou. A partida inteira precisa viajar com a mensagem.

O diário comum passa de dezenas de milhares de caracteres, e o de Scoundrel e o de Regicide foram reescritos num formato de
bits (`short-journal.ts`). Uma partida típica ocupa cerca de 250 bytes. As maiores encontradas foram 290 no Scoundrel e 955
no Regicide com quatro jogadores.

## Decisão

Desenhar um cartaz com o resultado, as estatísticas e um QR code que contém a partida. Quem recebe abre o Open Cards, escolhe a
imagem e assiste.

- O código guarda só os fatos, sem nome, data ou aparelho. Os jogadores viram “Jogador 1”, “Jogador 2”.
- Só partida encerrada pode ser compartilhada, porque os fatos revelam o baralho e as mãos.
- A imagem é lida de volta antes de ser entregue. O leitor falha sempre com um dos tamanhos de código, e nesse caso o nível de
  correção muda.
- Quem recebe só assiste: a partida não é guardada.

## Consequências

- O formato de bits tem versão, e as versões antigas precisam continuar legíveis: há imagens delas com as pessoas.
- O código sobrevive à compressão do WhatsApp, o que foi provado com partidas de verdade. Os bytes do arquivo não sobrevivem.
- Quem recorta ou edita a imagem perde a partida.
- O leitor de QR code (`jsqr`, Apache 2.0) entra no site, num arquivo à parte que não atrasa a abertura.
  O aplicativo o guarda junto com o resto, para funcionar sem internet.
- Onde o navegador não envia arquivos, como no Firefox, a pessoa baixa a imagem e a manda por conta própria.

## Alternativas descartadas

- **A partida no link:** caberia, mas o endereço ficaria enorme e cada aplicativo corta num tamanho.
- **A partida nos metadados ou nos pixels da imagem:** o WhatsApp grava a imagem de novo e apaga os dois.
- **Um arquivo próprio:** não mostra nada na conversa, e poucos aparelhos saberiam abri-lo.
- **Gzip sobre o formato de bits:** aumenta o tamanho, porque já não há o que comprimir.
