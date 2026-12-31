import type { TaggedLiteral } from '../vendor/datastar-rocket.js'

/**
 * Por onde e em quanto tempo se fala com um jogador. `player` é a variável do `data-for`. Quem ouve a
 * tela já tem isto no sinal ao lado do nome.
 */
export const pingMark = (html: TaggedLiteral, player: string) => html`
  <span class="ping" aria-hidden="true">
    <i data-attr:data-path="${player}.path"></i>
    <span class="path-name" data-text="${player}.pathName"></span>
    <span data-text="${player}.ping"></span>
  </span>
`
