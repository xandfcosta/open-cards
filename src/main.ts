import '@fontsource/jacquard-24'
import '@fontsource-variable/familjen-grotesk'
import './styles.css'
import './components/playing-card'
import './game-menu'
import './regicide/regicide-game'
import './scoundrel/scoundrel-game'
import './scoundrel/scoundrel-mirror'
import { roomToWatch } from './net/watch-link'

const open = (tag: string, title: string): HTMLElement => {
  document.title = title
  return document.createElement(tag)
}

const screenFor = (hash: string): HTMLElement => {
  const room = roomToWatch(hash)
  if (room) {
    const mirror = open('scoundrel-mirror', 'Scoundrel ao vivo')
    mirror.setAttribute('room', room)
    return mirror
  }
  switch (hash) {
    case '#scoundrel':
      return open('scoundrel-game', 'Scoundrel')
    case '#regicide':
      document.documentElement.dataset.game = 'regicide'
      return open('regicide-game', 'Regicide')
    default:
      return open('game-menu', 'Jogos de cartas')
  }
}

document.body.append(screenFor(location.hash))

// Trocar de tela só muda o hash, e isso não recarrega a página sozinho.
addEventListener('hashchange', () => location.reload())
