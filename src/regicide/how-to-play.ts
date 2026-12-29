import { card, rankOf, type Suit } from '../cards'
import type { GameRules, RuleExample, RuleSection } from '../components/rules-sheet'
import { faceOf } from './art'
import {
  attackOf,
  freshEnemy,
  healthOf,
  MAX_COMBO_CARDS,
  MAX_COMBO_TOTAL,
  SETUP,
  SOLO_JESTERS,
} from './engine'

/** O ataque do valete, da dama e do rei. */
const [JACK_ATTACK, QUEEN_ATTACK, KING_ATTACK] = [11, 12, 13].map((value) =>
  attackOf(freshEnemy(card('clubs', value))),
)

const example = (suit: Suit, value: number, title: string, text: string): RuleExample => {
  const shown = card(suit, value)
  return {
    face: faceOf({ id: shown.id, suit, rank: rankOf(shown), value, name: '' }),
    title,
    text,
  }
}

const enemy = (suit: Suit, value: number, title: string): RuleExample => {
  const fresh = freshEnemy(card(suit, value))
  return example(
    suit,
    value,
    title,
    `Vida ${healthOf(fresh)}, ataque ${attackOf(fresh)}.`,
  )
}

const JESTER: RuleExample = {
  face: faceOf({ id: '', suit: 'jester', rank: '', value: 0, name: '' }),
  title: 'Coringa',
  text: 'Jogado sozinho, cancela a imunidade do inimigo e evita o ataque dele. Quem o jogou escolhe de quem é a vez.',
}

const POWERS: readonly RuleExample[] = [
  example('clubs', 6, 'Paus: golpe', 'O dano da jogada dobra.'),
  example(
    'spades',
    6,
    'Espadas: escudo',
    'Diminui o ataque do inimigo no valor da jogada. O efeito se soma e dura até ele cair.',
  ),
  example(
    'hearts',
    6,
    'Copas: cura',
    'Embaralha o descarte e devolve ao fundo da taverna tantas cartas quanto o valor da jogada.',
  ),
]

const HANDS = [2, 3, 4]
  .map((players) => `${SETUP[players]?.handSize} cartas em ${players} jogadores`)
  .join(', ')

const soloSections: readonly RuleSection[] = [
  {
    title: 'Jogar sozinho',
    text: [
      `A mão tem no máximo ${SETUP[1]?.handSize} cartas.`,
      `Você tem ${SOLO_JESTERS} Coringas fora do baralho. Cada um descarta a sua mão e compra outra cheia, antes de atacar ou de cobrir um ataque.`,
      'Vencer sem usar nenhum vale ouro. Com um, prata. Com os dois, bronze.',
    ],
  },
]

const tableSections: readonly RuleSection[] = [
  {
    title: 'Entre amigos',
    text: [
      'A ordem dos jogadores é sorteada a cada partida.',
      `A mão tem no máximo ${HANDS}.`,
      'Ninguém pode contar quais cartas tem na mão, nem dar pistas sobre elas.',
      'Em vez de atacar, você pode passar a vez, mas ainda sofre o ataque do inimigo. Se todos os outros passaram na última vez deles, você precisa jogar.',
    ],
  },
  {
    title: 'Com 3 ou 4 jogadores',
    text: [
      `A taverna ganha Coringas: ${SETUP[3]?.jesters} com 3 jogadores e ${SETUP[4]?.jesters} com 4.`,
    ],
    examples: [JESTER],
  },
]

/** Para quem são as regras: quem joga sozinho, quem está numa mesa ou quem ainda vai escolher. */
type Audience = 'solo' | 'friends' | 'both'

const MODE_SECTIONS: Readonly<Record<Audience, readonly RuleSection[]>> = {
  solo: soloSections,
  friends: tableSections,
  both: [...tableSections, ...soloSections],
}

export const CREDIT =
  'Regicide foi criado por Paul Abrahams, Luke Badger e Andy Richdale.'

/** Escritas por nós, de acordo com o que o motor faz. Sozinho e entre amigos as regras mudam. */
export const howToPlay = (audience: Audience): GameRules => ({
  sections: [
    {
      title: 'Objetivo',
      text: [
        audience === 'solo'
          ? 'Derrube os doze nobres do castelo, um de cada vez: primeiro os valetes, depois as damas e por fim os reis.'
          : 'Derrubem juntos os doze nobres do castelo, um de cada vez: primeiro os valetes, depois as damas e por fim os reis. Se um jogador cair, todos perdem.',
      ],
      examples: [
        enemy('spades', 11, 'Valete'),
        enemy('hearts', 12, 'Dama'),
        enemy('clubs', 13, 'Rei'),
      ],
    },
    {
      title: 'O seu turno',
      text: [
        'Primeiro, ataque: o valor da carta vira dano, e o naipe ativa um poder. O dano se acumula até o nobre cair.',
        'Se ele continuar de pé, é a vez dele: descarte cartas que somem pelo menos o ataque dele. Quem não consegue perde a partida.',
        'Quem derruba o nobre não sofre ataque e joga de novo contra o próximo.',
      ],
    },
    {
      title: 'O poder de cada naipe',
      text: [
        'O nobre é imune ao próprio naipe: a carta causa dano, mas fica sem o poder.',
      ],
      examples: [
        ...POWERS,
        example(
          'diamonds',
          6,
          'Ouros: compra',
          audience === 'solo'
            ? `Compra tantas cartas quanto o valor da jogada, até encher a mão, que tem ${SETUP[1]?.handSize}.`
            : 'Compra tantas cartas quanto o valor da jogada. Uma por pessoa, em volta da mesa, pulando quem está com a mão cheia.',
        ),
      ],
    },
    {
      title: 'Jogar cartas juntas',
      text: [
        `De 2 a ${MAX_COMBO_CARDS} cartas do mesmo número podem ir juntas, se a soma não passar de ${MAX_COMBO_TOTAL}. Os valores se somam, e cada naipe jogado ativa o poder dele com o total.`,
      ],
      examples: [
        example(
          'clubs',
          14,
          'Ás',
          'Vale 1. Pode ir sozinho ou junto com uma outra carta qualquer, menos o Coringa.',
        ),
      ],
    },
    {
      title: 'O nobre derrubado',
      text: [
        `Com o dano exato, ele vai para o topo da taverna. Com dano a mais, vai para o descarte. Nos dois casos pode acabar na mão de alguém, e lá vale o ataque que tinha: ${JACK_ATTACK}, ${QUEEN_ATTACK} ou ${KING_ATTACK}.`,
      ],
    },
    ...MODE_SECTIONS[audience],
  ],
  credit: CREDIT,
  manual: 'https://www.badgersfrommars.com/assets/RegicideRulesA4.pdf',
})
