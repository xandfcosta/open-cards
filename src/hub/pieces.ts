import type { TaggedLiteral } from '../vendor/datastar-rocket.js'
import { regicideCover, scoundrelCover } from './covers'
import type { GameEntry, GameLink } from './view'

/** O que o hub e a página do jogo desenham igual. Quem usa `playLink` tem a ação `follow`. */

const COVERS = { scoundrel: scoundrelCover, regicide: regicideCover }

export const coverOf = (html: TaggedLiteral, { id }: GameEntry) => COVERS[id](html)

export const playIcon = (html: TaggedLiteral) => html`
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18l14-9z" /></svg>
`

/** Quanto já passou da partida que o link continua. */
export const progressBar = (html: TaggedLiteral, link: GameLink | undefined) =>
  link?.done === undefined
    ? ''
    : html`<i class="progress" style="${`--done: ${link.done}`}"></i>`

export const playLink = (html: TaggedLiteral, game: GameEntry, index: number) => {
  const link = game.links[index]
  if (!link) return ''
  return html`
    <a
      class="${index === 0 ? 'lead' : 'other'}"
      href="${link.href}"
      data-on:click="${`@follow('${game.id}', ${index})`}"
    >${index === 0 ? playIcon(html) : ''}${link.label}${progressBar(html, link)}</a>
  `
}
