import './styles.css'
import './hub/game-menu'
import './hub/rules-page'
import './regicide/regicide-game'
import './regicide/regicide-table'
import './scoundrel/scoundrel-game'
import './scoundrel/scoundrel-mirror'
import { changeScreen, type SharedPiece } from './effects/screen-change'
import { roomIn } from './net/room-link'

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

document.body.append(screenFor(location.hash))

/** Em cada jogo, a figura da capa encolhe até virar o verso das cartas, e volta na saída. */
const EMBLEMS: Readonly<Record<string, { cover: string; pile: string }>> = {
  '#scoundrel': {
    cover: '.cover[data-cover="scoundrel"]',
    pile: 'dungeon-table .dungeon-pile .stack',
  },
  '#regicide': {
    cover: '.cover[data-cover="regicide"]',
    pile: 'castle-table .tavern-pile .stack',
  },
}

interface Change {
  readonly kind: 'enter' | 'leave' | 'read'
  readonly piece?: SharedPiece
}

const isHub = (hash: string) => hash === '' || hash === '#'
const isRules = (hash: string) => hash.endsWith('-rules')

const changeBetween = (from: string, to: string): Change | null => {
  if ((isHub(from) && isRules(to)) || (isRules(from) && isHub(to)))
    return { kind: 'read' }
  const entered = EMBLEMS[to]
  if (entered && isHub(from))
    return { kind: 'enter', piece: { from: entered.cover, to: entered.pile } }
  const left = EMBLEMS[from]
  if (left && to === '')
    return { kind: 'leave', piece: { from: left.pile, to: left.cover } }
  return null
}

// Trocar de tela só muda o hash. Entre o hub e um jogo a troca é animada; as outras telas abrem
// salas, então recomeçam do zero.
addEventListener('hashchange', ({ oldURL }) => {
  const change = changeBetween(new URL(oldURL).hash, location.hash)
  if (!change) {
    location.reload()
    return
  }
  changeScreen(
    change.kind,
    () => {
      document.body.replaceChildren(screenFor(location.hash))
      scrollTo(0, 0)
    },
    change.piece,
  )
})
