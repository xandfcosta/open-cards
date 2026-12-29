import { card, cardLabeled, rankOf } from '../cards'
import type { CardFace } from '../components/card-mat'
import { readRules } from '../components/read-rules'
import type { GameRules } from '../components/rules-sheet'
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
import text from './how-to-play.md?raw'

const noble = (value: number) => freshEnemy(card('clubs', value))
const [jack, queen, king] = [noble(11), noble(12), noble(13)] as const

const NUMBERS = {
  jackHealth: healthOf(jack),
  jackAttack: attackOf(jack),
  queenHealth: healthOf(queen),
  queenAttack: attackOf(queen),
  kingHealth: healthOf(king),
  kingAttack: attackOf(king),
  maxComboCards: MAX_COMBO_CARDS,
  maxComboTotal: MAX_COMBO_TOTAL,
  soloHand: SETUP[1]?.handSize,
  soloJesters: SOLO_JESTERS,
  handOfTwo: SETUP[2]?.handSize,
  handOfThree: SETUP[3]?.handSize,
  handOfFour: SETUP[4]?.handSize,
  jestersOfThree: SETUP[3]?.jesters,
  jestersOfFour: SETUP[4]?.jesters,
}

const faceLabeled = (label: string): CardFace => {
  if (label === 'Coringa')
    return faceOf({ id: '', suit: 'jester', rank: '', value: 0, name: '' })
  const shown = cardLabeled(label)
  return faceOf({ ...shown, rank: rankOf(shown), name: '' })
}

export const CREDIT =
  'Regicide foi criado por Paul Abrahams, Luke Badger e Andy Richdale.'

/** Para quem são as regras: quem joga sozinho, quem está numa mesa ou quem ainda vai escolher. */
type Audience = 'solo' | 'friends' | 'both'

/** Sozinho e entre amigos as regras mudam. */
export const howToPlay = (audience: Audience): GameRules => ({
  sections: readRules(text, { numbers: NUMBERS, faceOf: faceLabeled, audience }),
  credit: CREDIT,
  manual: 'https://www.badgersfrommars.com/assets/RegicideRulesA4.pdf',
})
