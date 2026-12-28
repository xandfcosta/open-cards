import type { CardHelp } from '../components/card-tip'
import { nameOf } from './art'
import { kindOf, MAX_HEALTH } from './engine'
import type { CardView, GameView, SlotView } from './view'

const monsterLines = (monster: CardView, { choices }: SlotView, armed: boolean) => {
  const reached = choices.some(({ fight }) => fight === 'weapon')
  return [
    `Monstro de força ${monster.value}. Com as mãos, tira tudo isso da sua vida. Com uma arma, só o que passar da força dela.`,
    armed && !reached && choices.length > 0
      ? 'Sua arma não alcança este: depois de matar um monstro, ela só serve contra os mais fracos que ele.'
      : '',
  ]
}

const choiceLines = ({ choices }: SlotView): string[] =>
  choices.map(({ label, effect }) => `${label}: ${effect}.`)

const roomLines = (card: CardView, slot: SlotView, armed: boolean): string[] => {
  switch (kindOf(card)) {
    case 'monster':
      return [...monsterLines(card, slot, armed), ...choiceLines(slot)]
    case 'potion':
      return [
        `Recupera até ${card.value} de vida, sem passar de ${MAX_HEALTH}. Só a primeira poção do turno faz efeito.`,
        ...choiceLines(slot),
      ]
    case 'weapon':
      return [
        `Tira ${card.value} do dano de cada monstro. Depois de matar um, só alcança os mais fracos que ele.`,
        armed ? 'Equipar descarta a arma atual, com os monstros mortos por ela.' : '',
      ]
  }
}

/**
 * O que a carta faz agora, para quem joga e para quem assiste. Os números da jogada são os das
 * escolhas da view, que vêm do motor.
 */
export const explainCard = (card: CardView, view: GameView): CardHelp => {
  const explained = (...lines: string[]): CardHelp => ({
    title: nameOf(card),
    lines: lines.filter(Boolean),
  })
  const slot = view.room.find((other) => other.filled && other.card.id === card.id)
  if (slot) return explained(...roomLines(card, slot, view.armed))
  if (view.armed && view.weapon.id === card.id)
    return explained(
      `Sua arma. Tira ${card.value} do dano de cada monstro.`,
      `${view.weaponReach}.`,
    )
  if (view.slain.some(({ id }) => id === card.id))
    return explained(
      'Morto com a arma equipada. A arma só alcança monstros mais fracos que o último que matou.',
    )
  return explained('No descarte. Não volta mais nesta partida.')
}
