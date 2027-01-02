import type { TaggedLiteral } from '../vendor/datastar-rocket.js'
import { regicideCover, scoundrelCover } from './covers'
import type { GameEntry, GameLink } from './view'

/** O que o hub e a página do jogo desenham igual. Quem usa `playLink` tem a ação `follow`. */

export const NO_MATCHES =
  'As partidas que você jogar aparecem aqui, e dá para rever cada jogada.'
export const UNREADABLE_MATCHES =
  'O navegador não deixou abrir as partidas guardadas. Se esta é uma janela anônima, tente numa comum.'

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

/** Usa `$$confirming`, de quem o desenha: o endereço do link que espera o segundo toque. */
const confirmLink = (html: TaggedLiteral, link: GameLink, follow: string) => {
  const asked = `$$confirming === '${link.href}'`
  return html`
  <a
    class="other"
    href="${link.href}"
    data-text="${`${asked} ? '${link.confirm}' : '${link.label}'`}"
    data-on:click="${`${asked} ? ${follow} : (evt.preventDefault(), $$confirming = '${link.href}')`}"
    data-on:blur="$$confirming = ''"
  ></a>
`
}

export const playLink = (html: TaggedLiteral, game: GameEntry, index: number) => {
  const link = game.links[index]
  if (!link) return ''
  const follow = `@follow('${game.id}', ${index})`
  if (link.confirm) return confirmLink(html, link, follow)
  return html`
    <a
      class="${index === 0 ? 'lead' : 'other'}"
      href="${link.href}"
      data-on:click="${follow}"
    >${index === 0 ? playIcon(html) : ''}${link.label}${progressBar(html, link)}</a>
  `
}
