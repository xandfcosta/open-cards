import { card as cardOf, type Suit } from '../cards'
import type { CardHelp } from '../components/card-tip'
import { isValidPlay } from './engine'
import { type CardView, capitalize, countCards, type GameView, SUIT_NAMES } from './view'

const powerOf = (suit: Suit, strength: number, solo: boolean): string => {
  switch (suit) {
    case 'spades':
      return `Escudo: tira ${strength} do ataque do inimigo até ele cair.`
    case 'hearts':
      return `Cura: embaralha o descarte e devolve até ${countCards(strength)} ao fundo da taverna.`
    case 'diamonds':
      return solo
        ? `Compra até ${countCards(strength)}, sem passar do limite da mão.`
        : `Compra até ${countCards(strength)}, uma por jogador a partir de você, sem passar do limite da mão.`
    case 'clubs':
      return `Golpe: o dano dobra, de ${strength} para ${strength * 2}.`
  }
}

const immunityLine = (suit: Suit): string => {
  const power =
    suit === 'spades'
      ? 'o escudo só passa a valer se um Coringa tirar a imunidade'
      : 'a carta causa dano, mas fica sem o poder'
  return `O inimigo é imune a ${SUIT_NAMES[suit]}: ${power}.`
}

/** Quantas cartas deste valor o motor aceita numa jogada só. */
const comboSize = (value: number): number => {
  const suits = Object.keys(SUIT_NAMES) as Suit[]
  const same = suits.map((suit) => cardOf(suit, value))
  return same.filter((_card, i) => isValidPlay(same.slice(0, i + 1))).length
}

const comboLine = ({ rank, value }: CardView): string => {
  if (rank === 'A')
    return 'Pode ir junto com outra carta, menos o Coringa: os ataques se somam, e cada poder usa o total.'
  const size = comboSize(value)
  return size > 1
    ? `Pode ir junto com outras cartas ${rank}, até ${size} no total, ou com um Ás.`
    : 'Pode ir junto com um Ás.'
}

const handLines = (card: CardView, view: GameView, solo: boolean): string[] => {
  const { suit, value } = card
  if (view.suffering)
    return [
      `Descartada agora, cobre ${value} dos ${view.enemy.attack} do ataque.`,
      'No descarte, o poder do naipe não vale.',
    ]
  if (suit === 'jester')
    return [
      'Acaba com a imunidade do inimigo, e você escolhe quem joga em seguida.',
      'É jogado sozinho e não causa dano. Também não cobre ataque nenhum.',
    ]
  return [
    `Ataque ${value}. Descartada, cobre ${value} de um ataque.`,
    suit === view.enemy.immuneTo ? immunityLine(suit) : powerOf(suit, value, solo),
    comboLine(card),
  ]
}

const enemyLines = ({ enemy }: GameView): string[] => [
  `Vida ${enemy.healthLeft} de ${enemy.health}. Ataque ${enemy.attack}.`,
  enemy.immuneTo === 'none'
    ? 'Um Coringa acabou com a imunidade: todos os naipes têm poder contra ele.'
    : `Imune a ${SUIT_NAMES[enemy.immuneTo]}: esse naipe causa dano, mas fica sem o poder.`,
  enemy.healthLeft > 0
    ? `Com ${enemy.healthLeft} de dano exato, vai para o topo da taverna. Com mais, vai para o descarte.`
    : '',
]

/**
 * O que a carta faz agora, só com o que o jogador já vê. Uma carta que não está em lugar nenhum da
 * view está de passagem, e não se explica.
 */
export const explainCard = (
  card: CardView,
  view: GameView,
  solo: boolean,
): CardHelp | null => {
  const explained = (lines: readonly string[]): CardHelp => ({
    title: capitalize(card.name),
    lines: lines.filter(Boolean),
  })
  if (card.id === view.enemy.card.id) return explained(enemyLines(view))
  if (view.hand.some(({ id }) => id === card.id))
    return explained(handLines(card, view, solo))
  if (view.table.some(({ id }) => id === card.id))
    return explained([
      card.suit === 'jester'
        ? 'Já foi jogado, e tirou a imunidade do inimigo.'
        : 'Já foi jogada contra este inimigo.',
      card.suit === 'spades' && view.enemy.immuneTo !== 'spades'
        ? 'O escudo dela continua valendo.'
        : '',
      'Vai para o descarte quando ele cair.',
    ])
  return null
}
