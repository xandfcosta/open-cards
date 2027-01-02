import '../app/app-notices'
import './top-bar.css'
import type { TaggedLiteral } from '../vendor/datastar-rocket.js'
import { GAMES_LINK, MATCHES_LINK } from './sections'

/** O topo do catálogo, sempre à vista. `home` é o nome do site ou a volta a ele. */
export const topBar = (html: TaggedLiteral, home: unknown) => html`
  <header class="top-bar">
    ${home}
    <nav aria-label="Seções">
      <a href="${GAMES_LINK}">Jogos</a>
      <a href="${MATCHES_LINK}">Partidas</a>
    </nav>
    <app-notices></app-notices>
  </header>
`
