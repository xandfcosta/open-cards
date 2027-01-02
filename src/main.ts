import './styles.css'
import './hub/game-details'
import './hub/game-menu'
import './hub/rules-page'
import { isHub, isSection, showSection } from './hub/sections'
import './past/past-match'
import './regicide/regicide-game'
import './regicide/regicide-table'
import './scoundrel/scoundrel-game'
import './scoundrel/scoundrel-mirror'
import { awaitInvitation } from './app/install'
import { keepOffline } from './app/updates'
import { changeScreen, type SharedPiece } from './effects/screen-change'
import { roomIn } from './net/room-link'
import { detailsIn, matchIn } from './past/link'
import { RECEIVED_LINK, receivedMatch } from './past/received'
import { GAME_NAMES } from './past/view'

const open = (tag: string, title: string): HTMLElement => {
  document.title = title
  return document.createElement(tag)
}

const rulesPage = (game: string, name: string): HTMLElement => {
  const page = open('rules-page', `Como jogar ${name}`)
  page.setAttribute('game', game)
  return page
}

const screenFor = (hash: string): HTMLElement => {
  const table = roomIn(hash, 'join')
  if (table) {
    const guest = open('regicide-table', 'Regicide')
    guest.setAttribute('room', table)
    return guest
  }
  const room = roomIn(hash, 'watch')
  if (room) {
    const mirror = open('scoundrel-mirror', 'Scoundrel ao vivo')
    mirror.setAttribute('room', room)
    return mirror
  }
  const match = matchIn(hash)
  if (match) {
    const past = open('past-match', 'Rever a partida')
    past.setAttribute('match', match)
    return past
  }
  const received = hash === RECEIVED_LINK ? receivedMatch() : null
  if (received) {
    const player = open('match-player', 'Partida recebida')
    player.setAttribute('match', JSON.stringify(received))
    player.toggleAttribute('received', true)
    return player
  }
  const game = detailsIn(hash)
  if (game) {
    const details = open('game-details', GAME_NAMES[game] ?? 'Open Cards')
    details.setAttribute('game', game)
    return details
  }
  switch (hash) {
    case '#scoundrel':
      return open('scoundrel-game', 'Scoundrel')
    case '#regicide':
      return open('regicide-game', 'Regicide')
    case '#scoundrel-rules':
      return rulesPage('scoundrel', 'Scoundrel')
    case '#regicide-rules':
      return rulesPage('regicide', 'Regicide')
    case '#regicide-table':
      return open('regicide-table', 'Regicide')
    default:
      return open('game-menu', 'Open Cards')
  }
}

awaitInvitation()
keepOffline()
document.body.append(screenFor(location.hash))

/** Em cada jogo, a figura da capa encolhe até virar o verso das cartas, e volta na saída. */
const EMBLEMS: Readonly<Record<string, { cover: string; pile: string }>> = {
  '#scoundrel': {
    cover: '[data-game="scoundrel"] .scene',
    pile: 'dungeon-table .dungeon-pile .stack',
  },
  '#regicide': {
    cover: '[data-game="regicide"] .scene',
    pile: 'castle-table .tavern-pile .stack',
  },
}

interface Change {
  readonly kind: 'enter' | 'leave' | 'grow' | 'open' | 'close'
  readonly piece?: SharedPiece
}

/** A cena em que a pessoa tocou, para a página do jogo crescer a partir dela. */
let touched: Element | null = null
addEventListener(
  'click',
  ({ target }) => {
    const link = target instanceof Element ? target.closest('.poster, .tile') : null
    touched = link?.querySelector('.still, .cover') ?? null
  },
  { capture: true },
)

/** Quão longe do hub a tela está: ir mais fundo avança, e o contrário volta. */
const depthOf = (hash: string): number => {
  if (isHub(hash)) return 0
  if (detailsIn(hash)) return 1
  return matchIn(hash) || hash === RECEIVED_LINK ? 3 : 2
}

const changeBetween = (from: string, to: string): Change | null => {
  // Uma sala aberta por link tem o endereço dela: só recarregando se troca de sala.
  if ([from, to].some((hash) => roomIn(hash, 'join') || roomIn(hash, 'watch')))
    return null
  const [before, after] = [depthOf(from), depthOf(to)]
  const entered = EMBLEMS[to]
  if (entered && before < 2)
    return { kind: 'enter', piece: { from: entered.cover, to: entered.pile } }
  const left = EMBLEMS[from]
  if (left && after === 0)
    return { kind: 'leave', piece: { from: left.pile, to: left.cover } }
  // Do topo do hub à página de um jogo e de volta, a capa é a mesma cena.
  if (before + after === 1 && !isSection(to))
    return {
      kind: 'grow',
      piece: { from: touched ?? '.scene', to: '.scene', quick: true },
    }
  return { kind: after > before ? 'open' : 'close' }
}

/** A partida passada vem do banco: a troca espera um pouco, para não mostrar a página vazia. */
const settled = async () => {
  for (let tries = 0; tries < 20 && document.querySelector('past-match'); tries++)
    await new Promise((resolve) => setTimeout(resolve, 20))
}

// Trocar de tela só muda o hash.
addEventListener('hashchange', ({ oldURL }) => {
  const from = new URL(oldURL).hash
  // De uma seção a outra do hub, o navegador já rola a página.
  if (isHub(from) && isHub(location.hash)) return
  const change = changeBetween(from, location.hash)
  if (!change) {
    location.reload()
    return
  }
  changeScreen(
    change.kind,
    () => {
      document.body.replaceChildren(screenFor(location.hash))
      showSection()
      return settled()
    },
    change.piece,
  )
  touched = null
})
