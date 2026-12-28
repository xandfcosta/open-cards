import '@fontsource/jacquard-24'
import '@fontsource-variable/familjen-grotesk'
import './styles.css'
import './components/playing-card'
import './scoundrel/scoundrel-game'
import './scoundrel/scoundrel-mirror'
import { roomToWatch } from './net/watch-link'

const room = roomToWatch(location.hash)
const screen = document.createElement(room ? 'scoundrel-mirror' : 'scoundrel-game')
if (room) screen.setAttribute('room', room)
document.body.append(screen)

// Colar outro link na mesma aba só muda o hash, e isso não recarrega a página sozinho.
addEventListener('hashchange', () => location.reload())
