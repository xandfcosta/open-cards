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

/** Usa `$$giving_up`, de quem o desenha. */
const giveUpLink = (html: TaggedLiteral, link: GameLink, follow: string) => html`
  <a
    class="other"
    href="${link.href}"
    data-text="${`$$giving_up ? 'Desistir da atual?' : '${link.label}'`}"
    data-on:click="${`$$giving_up ? ${follow} : (evt.preventDefault(), $$giving_up = true)`}"
    data-on:blur="$$giving_up = false"
  ></a>
`

export const playLink = (html: TaggedLiteral, game: GameEntry, index: number) => {
  const link = game.links[index]
  if (!link) return ''
  const follow = `@follow('${game.id}', ${index})`
  if (link.givesUp) return giveUpLink(html, link, follow)
  return html`
    <a
      class="${index === 0 ? 'lead' : 'other'}"
      href="${link.href}"
      data-on:click="${follow}"
    >${index === 0 ? playIcon(html) : ''}${link.label}${progressBar(html, link)}</a>
  `
}
