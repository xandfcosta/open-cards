import { card, rankOf, type Suit } from '../cards'
import type { GameRules, RuleExample } from '../components/rules-sheet'
import { BACK, figureOf, lightOf, nameOf } from './art'
import { CARDS_PER_TURN, MAX_HEALTH, ROOM_SIZE } from './engine'

const example = (suit: Suit, value: number, title: string, text: string): RuleExample => {
  const shown = card(suit, value)
  return {
    face: {
      suit,
      rank: rankOf(shown),
      art: figureOf(shown).art,
      back: BACK,
      light: lightOf(shown),
      name: nameOf(shown),
    },
    title,
    text,
  }
}

const WEAPON = 5
const MONSTER = 11
const WEAKER = 6

export const CREDIT = 'Scoundrel foi criado por Zach Gage e Kurt Bieg.'

/** Escritas por nós, de acordo com o que o motor faz. */
export const howToPlay: GameRules = {
  sections: [
    {
      title: 'Objetivo',
      text: [
        `Atravesse a masmorra inteira, carta por carta, sem perder toda a vida. Você começa com ${MAX_HEALTH}, que também é o máximo.`,
      ],
    },
    {
      title: 'Cada sala',
      text: [
        `A sala tem ${ROOM_SIZE} cartas. Enfrente ${CARDS_PER_TURN}, na ordem que quiser. A que sobrar continua na mesa, e a próxima sala se completa em volta dela.`,
        'Antes de enfrentar a primeira carta, você pode evitar a sala. As cartas dela vão para o fundo da masmorra. Não dá para evitar duas salas seguidas.',
      ],
    },
    {
      title: 'As cartas',
      text: [],
      examples: [
        example(
          'spades',
          MONSTER,
          'Monstros, de paus e espadas',
          'Com as mãos nuas, você perde o valor inteiro do monstro em vida. O J vale 11, a Q 12, o K 13 e o Ás 14.',
        ),
        example(
          'diamonds',
          WEAPON,
          'Armas, de ouros',
          `A arma desconta o valor dela do dano. Com esta, um monstro ${MONSTER} tira ${MONSTER - WEAPON} de vida. Pegar outra arma descarta a anterior.`,
        ),
        example(
          'hearts',
          7,
          'Poções, de copas',
          `Devolvem o próprio valor em vida, sem passar de ${MAX_HEALTH}. Só a primeira de cada sala cura; a segunda é desperdiçada.`,
        ),
      ],
    },
    {
      title: 'A arma se desgasta',
      text: [
        'Uma arma nova enfrenta qualquer monstro. Depois disso, ela só serve contra um monstro mais fraco que o último que matou.',
      ],
      examples: [
        example(
          'clubs',
          WEAKER,
          `Depois de matar um ${WEAKER}`,
          `A arma só alcança monstros de ${WEAKER - 1} para baixo. Contra os outros, restam as mãos nuas, que não desgastam a arma.`,
        ),
      ],
    },
    {
      title: 'Fim e pontos',
      text: [
        `Quem sai vivo marca a vida que restou. Se terminar com ${MAX_HEALTH} e a última carta for uma poção, soma também o valor dela.`,
        'Quem morre fica com pontos negativos: a soma dos monstros que ainda estavam no monte da masmorra.',
      ],
    },
  ],
  credit: CREDIT,
  manual: 'http://www.stfj.net/art/2011/Scoundrel.pdf',
}
