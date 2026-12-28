import '@fontsource/jacquard-24'
import '@fontsource-variable/familjen-grotesk'
import './styles.css'
import './components/playing-card'
import './game-menu'
import './regicide/regicide-game'
import './regicide/regicide-table'
import './scoundrel/scoundrel-game'
import './scoundrel/scoundrel-mirror'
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
      return open('game-menu', 'Jogos de cartas')
  }
}

document.body.append(screenFor(location.hash))

// Trocar de tela só muda o hash, e isso não recarrega a página sozinho.
addEventListener('hashchange', () => location.reload())
