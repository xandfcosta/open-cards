import { cardLabeled, rankOf } from '../cards'
import { readRules } from '../components/read-rules'
import type { GameRules } from '../components/rules-sheet'
import { BACK, figureOf, lightOf, nameOf } from './art'
import { CARDS_PER_TURN, MAX_HEALTH, ROOM_SIZE } from './engine'
import text from './how-to-play.md?raw'

export const CREDIT = 'Scoundrel foi criado por Zach Gage e Kurt Bieg.'

export const howToPlay: GameRules = {
  sections: readRules(text, {
    numbers: {
      maxHealth: MAX_HEALTH,
      roomSize: ROOM_SIZE,
      cardsPerTurn: CARDS_PER_TURN,
    },
    faceOf: (label) => {
      const card = cardLabeled(label)
      return {
        suit: card.suit,
        rank: rankOf(card),
        art: figureOf(card).art,
        back: BACK,
        light: lightOf(card),
        name: nameOf(card),
      }
    },
  }),
  credit: CREDIT,
  manual: 'http://www.stfj.net/art/2011/Scoundrel.pdf',
}
