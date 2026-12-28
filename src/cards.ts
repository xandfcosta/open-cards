export type Suit = 'clubs' | 'spades' | 'diamonds' | 'hearts'

export interface Card {
  readonly id: string
  readonly suit: Suit
  /** 2 a 10 pelo número; J 11, Q 12, K 13, A 14. */
  readonly value: number
}

export type Random = () => number

const FACES: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }

export const card = (suit: Suit, value: number): Card => ({
  id: `${suit}-${value}`,
  suit,
  value,
})

export const rankOf = ({ value }: Card): string => FACES[value] ?? String(value)

/** Gerador determinístico (mulberry32): a mesma semente repete a mesma partida. */
export const seededRandom = (seed: number): Random => {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export const shuffle = <T>(items: readonly T[], random: Random): T[] => {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const current = result[i] as T
    result[i] = result[j] as T
    result[j] = current
  }
  return result
}
