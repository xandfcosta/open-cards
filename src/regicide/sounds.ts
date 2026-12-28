import type { SoundRecipe } from '../effects/sound'

export * from '../effects/table-sounds'

/** O que só acontece no castelo. */
export const shield: SoundRecipe = ({ metal, tone }) => {
  metal(0, 620, 0.9, 0.24)
  tone(0, { from: 180, to: 110, seconds: 0.18, volume: 0.5 })
}

export const heal: SoundRecipe = ({ tone }) => {
  for (const [i, note] of [294, 370, 440, 587].entries())
    tone(i * 0.08, {
      from: note,
      seconds: 0.8,
      volume: 0.1,
      wave: 'triangle',
      attack: 0.05,
    })
}

export const threat: SoundRecipe = ({ tone, noise }) => {
  for (const note of [73, 77])
    tone(0, {
      from: note,
      to: note * 0.9,
      seconds: 0.7,
      volume: 0.2,
      wave: 'sawtooth',
      attack: 0.08,
    })
  noise(0, { from: 300, to: 90, seconds: 0.5, volume: 0.35 })
}

export const reveal: SoundRecipe = ({ tone, noise }) => {
  for (const at of [0, 0.16, 0.42]) {
    tone(at, { from: 110, to: 52, seconds: 0.26, volume: 0.6 })
    noise(at, { from: 700, to: 150, seconds: 0.07, volume: 0.35 })
  }
}

export const sealBroken: SoundRecipe = ({ noise, metal }) => {
  noise(0, { filter: 'highpass', from: 3000, seconds: 0.2, volume: 0.4 })
  for (const [i, pitch] of [1900, 1500, 1100].entries()) metal(i * 0.06, pitch, 0.6, 0.12)
}

/** Avisa que chegou a vez de quem pode estar olhando para outro lado. */
export const yourTurn: SoundRecipe = ({ metal }) => {
  metal(0, 784, 1.1, 0.14)
  metal(0.14, 1046, 1.3, 0.12)
}
