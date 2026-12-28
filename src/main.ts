import '@fontsource/jacquard-24'
import '@fontsource-variable/familjen-grotesk'
import './styles.css'
import './components/playing-card'
import './hub/game-menu'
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

const openRegicide = (tag: string): HTMLElement => {
  document.documentElement.dataset.game = 'regicide'
  return open(tag, 'Regicide')
}

const screenFor = (hash: string): HTMLElement => {
  const table = roomIn(hash, 'join')
  if (table) {
    const guest = openRegicide('regicide-table')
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
      return openRegicide('regicide-game')
    case '#regicide-table':
      return openRegicide('regicide-table')
    default:
      return open('game-menu', 'Open Cards')
  }
}

document.body.append(screenFor(location.hash))

/** A criatura da capa do Scoundrel encolhe até virar o verso das cartas. */
const COVER = '.marquee[data-game="scoundrel"] .cover[data-cover="scoundrel"]'
const DUNGEON = 'dungeon-table .dungeon-pile .stack'
const CREATURE: Readonly<Record<string, SharedPiece>> = {
  enter: { name: 'creature', from: COVER, to: DUNGEON },
  leave: { name: 'creature', from: DUNGEON, to: COVER },
}

const changeBetween = (from: string, to: string): string | null => {
  if (to === '#scoundrel' && (from === '' || from === '#')) return 'enter'
  if (from === '#scoundrel' && to === '') return 'leave'
  return null
}

// Trocar de tela só muda o hash. Entre o hub e o Scoundrel a troca é animada; as outras telas
// abrem salas e mudam o tema da página, então recomeçam do zero.
addEventListener('hashchange', ({ oldURL }) => {
  const kind = changeBetween(new URL(oldURL).hash, location.hash)
  if (!kind) {
    location.reload()
    return
  }
  changeScreen(
    kind,
    () => document.body.replaceChildren(screenFor(location.hash)),
    CREATURE[kind],
  )
})
