import { playSound } from './sound'
import { defeat, victory } from './table-sounds'
import type { Timeline } from './timeline'

/** Esperar não é movimento: quem o reduz também precisa ver a carta que decidiu a partida. */
export const ENDING_MS = 1100

/** Deixa ver a última jogada, e só então anuncia o fim. */
export const tellEnding = (
  timeline: Timeline,
  won: boolean,
  onOver: () => void,
): void => {
  timeline.after(ENDING_MS, () => {
    playSound(won ? victory : defeat)
    navigator.vibrate?.(won ? [40, 60, 40, 60, 120] : 400)
    onOver()
  })
}
