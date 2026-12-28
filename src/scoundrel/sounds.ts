import type { SoundRecipe } from '../effects/sound'

export * from '../effects/table-sounds'

/** O que só acontece na masmorra. A força é a cura ou o valor da arma. */
export const gulp: SoundRecipe = ({ tone }, force) => {
  for (let i = 0; i < 4; i++)
    tone(i * 0.1, { from: 210 + i * 45, to: 480 + i * 70, seconds: 0.09, volume: 0.34 })
  for (const note of [262, 330, 392])
    tone(0.4, {
      from: note * (1 + 0.12 * force),
      seconds: 0.9,
      volume: 0.1,
      wave: 'triangle',
      attack: 0.12,
    })
}

export const equip: SoundRecipe = ({ noise, metal }, force) => {
  noise(0, {
    filter: 'bandpass',
    from: 1800,
    to: 6500,
    seconds: 0.24,
    volume: 0.35,
    focus: 2,
  })
  metal(0.2, 1150 - 420 * force, 1.1, 0.2)
}

export const heartbeat: SoundRecipe = ({ tone }) => {
  tone(0, { from: 68, to: 40, seconds: 0.14, volume: 0.6 })
  tone(0.2, { from: 58, to: 36, seconds: 0.17, volume: 0.45 })
}
