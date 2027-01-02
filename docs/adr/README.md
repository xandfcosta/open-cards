# Decisões de arquitetura

Cada arquivo registra uma decisão cara de reverter: o problema, o que foi escolhido, o que isso custa e o que foi
descartado. As regras que valem no dia a dia ficam no [CLAUDE.md](../../CLAUDE.md). Aqui fica o porquê delas.

| Nº | Decisão | Situação |
|---|---|---|
| [0001](0001-sem-servidor-proprio.md) | Conectar os jogadores direto, sem servidor próprio | aceita |
| [0002](0002-quem-cria-conduz-a-mesa.md) | Conduzir a mesa no navegador de quem a criou | aceita |
| [0003](0003-partida-como-eventos.md) | Guardar a partida como eventos e separar escrita de leitura | aceita |
| [0004](0004-telas-em-datastar-e-rocket.md) | Fazer as telas em Datastar com Rocket, copiados no repositório | aceita |
| [0005](0005-dominio-so-do-projeto.md) | Publicar num domínio só deste projeto | aceita |
| [0006](0006-partida-compartilhada-em-imagem.md) | Compartilhar uma partida dentro de uma imagem | aceita |

As cinco primeiras foram escritas em 31 de dezembro de 2026, a partir dos commits e das conversas da época. A data de cada
uma é a da decisão.

## Quando escrever uma

Quando voltar atrás custaria caro **e** alguém poderia propor o contrário por não saber o motivo. Escolha local ou fácil de
desfazer fica no corpo do commit.

## Como escrever

- O nome é `NNNN-assunto.md`, com o próximo número livre, e a linha entra na tabela acima.
- As partes são contexto, decisão, consequências e alternativas descartadas. Cabe em uma tela.
- Decisão aceita não se reescreve. Se ela mudar, escreva outra e marque a antiga como “substituída pela NNNN”.
