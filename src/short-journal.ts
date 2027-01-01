import { bitReader, bitWriter, type Codec } from './bits'
import { type Card, card, type Suit } from './cards'
import type { Rules } from './journal'

/** Aumente quando a leitura mudar. As versões antigas continuam sendo lidas: há imagens delas por aí. */
const VERSION = 1

const HEADER_BITS = 4
const ENTRY_COUNT_BITS = 12
const EVENT_COUNT_BITS = 4

const SUITS: readonly Suit[] = ['clubs', 'spades', 'diamonds', 'hearts']
const LOWEST = 2
const VALUES = 13
export const CARD_BITS = 6
/** Quantas cartas têm naipe. Um jogo pode dar os números seguintes às cartas que só ele tem. */
export const SUITED_CARDS = SUITS.length * VALUES

export const numberOf = ({ suit, value }: Card): number =>
  SUITS.indexOf(suit) * VALUES + value - LOWEST

export const cardNumbered = (number: number): Card => {
  const suit = SUITS[Math.floor(number / VALUES)]
  if (!suit) throw new RangeError(`Não existe a carta ${number}`)
  return card(suit, (number % VALUES) + LOWEST)
}

export const suitedCard: Codec<Card> = {
  write: (out, value) => out.put(numberOf(value), CARD_BITS),
  read: (input) => cardNumbered(input.take(CARD_BITS)),
}

type Entries<Event> = readonly (readonly Event[])[]

export interface ShortJournal<Event> {
  /** Falha se algum fato não couber no formato. */
  pack(entries: Entries<Event>): Uint8Array
  /** `null` quando os bytes não são uma partida que esta versão do app saiba ler. */
  unpack(bytes: Uint8Array): Entries<Event> | null
}

/**
 * A partida em poucos bytes, para caber numa imagem. Só serve para compartilhar: o app guarda o
 * diário comum. O estado de cada momento sai dos fatos anteriores, sem consultar as regras, então
 * mudar uma regra não estraga o que já foi compartilhado.
 */
export const shortJournal = <State, Event>(
  game: number,
  event: Codec<Event, State | null>,
  { evolve }: Pick<Rules<State, never, Event>, 'evolve'>,
): ShortJournal<Event> => ({
  pack: (entries) => {
    const out = bitWriter()
    let state: State | null = null
    out.put(VERSION, HEADER_BITS)
    out.put(game, HEADER_BITS)
    out.put(entries.length, ENTRY_COUNT_BITS)
    for (const events of entries) {
      out.put(events.length, EVENT_COUNT_BITS)
      for (const each of events) {
        event.write(out, each, state)
        state = evolve(state, each)
      }
    }
    return out.bytes()
  },
  unpack: (bytes) => {
    try {
      const input = bitReader(bytes)
      if (input.take(HEADER_BITS) !== VERSION) return null
      if (input.take(HEADER_BITS) !== game) return null
      let state: State | null = null
      const readEvent = () => {
        const each = event.read(input, state)
        state = evolve(state, each)
        return each
      }
      return Array.from({ length: input.take(ENTRY_COUNT_BITS) }, () =>
        Array.from({ length: input.take(EVENT_COUNT_BITS) }, readEvent),
      )
    } catch {
      // Uma imagem qualquer, ou uma partida cortada no meio: não há o que mostrar.
      return null
    }
  },
})
