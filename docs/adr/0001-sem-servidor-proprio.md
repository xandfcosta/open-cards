# 0001: Conectar os jogadores direto, sem servidor próprio

- **Situação:** aceita
- **Data:** 28 de dezembro de 2026

## Contexto

O projeto existe para testar até onde vai o multiplayer no navegador sem um servidor nosso para manter ou pagar. O WebRTC
liga dois navegadores direto, mas não os apresenta: antes de se conectar, eles precisam trocar dados por algum lugar.

## Decisão

Usar o Trystero. O encontro passa por relays Nostr públicos, e o jogo vai direto de um aparelho ao outro. O site é só um
conjunto de arquivos estáticos.

## Consequências

- Não há servidor, conta nem banco de dados para manter.
- Se os relays públicos caírem, ninguém novo entra. Quem já está conectado continua jogando.
- Algumas redes bloqueiam a conexão direta, e não há retransmissão (TURN) para contornar. A documentação do Trystero
  estima de 10 a 15% das conexões.
- O Trystero exige HTTPS ou localhost, até nos testes entre aparelhos.
- Conectado direto, um jogador pode descobrir o endereço IP do outro.
- Os testes de mesa no navegador dependem de serviços de terceiros, e por isso ficam fora da CI.

## Alternativas descartadas

- **PeerJS:** depende, por padrão, de um único servidor central.
- **NetplayJS:** é feito para jogos de ação e usa o servidor de encontro do próprio projeto.
- **js-libp2p:** exige um relay para ligar dois navegadores.
- **Troca manual por link ou QR code:** não usa serviço nenhum, mas pede duas trocas por par de jogadores. Segue em estudo
  para jogar sem internet.
- **Service worker no papel de servidor:** o WebRTC não existe dentro dele, e o navegador pode encerrá-lo quando ocioso.
