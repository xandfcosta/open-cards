import { keepMatch } from '../match-archive'
import { whenOnline } from '../net/host-room'
import { joinTableRoom, openTableRoom } from '../net/table-room'
import { freshRandom } from '../saved-match'
import { createTables } from './table-session'

/**
 * Duas abas seriam duas partidas diferentes na mesma sala. A reserva acaba ao ser solta ou quando a
 * aba fecha, e soltá-la só termina quando outra pessoa pode pegá-la.
 */
const reserve = (key: string): Promise<(() => Promise<void>) | null> =>
  new Promise((resolve, reject) => {
    const held: Promise<void> = navigator.locks.request(
      key,
      { ifAvailable: true },
      (lock) => {
        if (!lock) return resolve(null)
        return new Promise<void>((free) => {
          resolve(async () => {
            free()
            await held
          })
        })
      },
    )
    held.catch(reject)
  })

/** As mesas deste navegador. O hub e a tela do jogo precisam das mesmas. */
export const tables = createTables({
  openRoom: openTableRoom,
  joinRoom: joinTableRoom,
  storage: localStorage,
  isOnline: () => navigator.onLine,
  whenOnline,
  reserve,
  freshRandom,
  keepMatch,
})
