import type { SoundRecipe } from '../effects/sound'

/** Um som por momento do jogo. A força é o dano, a cura ou o valor da arma. */
export const card: SoundRecipe = ({ noise }) => {
  noise(0, {
    filter: 'bandpass',
    from: 1500,
    to: 4200,
    seconds: 0.11,
    volume: 0.4,
    focus: 0.9,
    attack: 0.02,
  })
  noise(0.13, { from: 900, to: 200, seconds: 0.05, volume: 0.45 })
}

export const pickUp: SoundRecipe = ({ noise }) =>
  noise(0, {
    filter: 'bandpass',
    from: 2600,
    to: 3800,
    seconds: 0.05,
    volume: 0.22,
    focus: 1.2,
    attack: 0.01,
  })

export const blade: SoundRecipe = ({ noise, metal, tone }) => {
  noise(0, {
    filter: 'bandpass',
    from: 7000,
    to: 1600,
    seconds: 0.14,
    volume: 0.9,
    focus: 1.2,
  })
  metal(0.05, 1450, 0.5, 0.16)
  tone(0.09, { from: 150, to: 60, seconds: 0.16, volume: 0.5 })
}

export const blow: SoundRecipe = ({ noise, tone }, force) => {
  tone(0, {
    from: 150 - 60 * force,
    to: 36,
    seconds: 0.2 + 0.3 * force,
    volume: 0.55 + 0.4 * force,
  })
  noise(0, {
    from: 1500 - 700 * force,
    to: 120,
    seconds: 0.12 + 0.16 * force,
    volume: 0.5 + 0.4 * force,
  })
}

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

export const shatter: SoundRecipe = ({ noise, tone }) => {
  for (let i = 0; i < 9; i++)
    tone(0.06 + Math.random() * 0.16, {
      from: 2600 + Math.random() * 3800,
      seconds: 0.12,
      volume: 0.09,
    })
  noise(0.06, { filter: 'highpass', from: 3500, seconds: 0.18, volume: 0.4 })
  tone(0.09, { from: 190, to: 90, seconds: 0.12, volume: 0.3 })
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

export const victory: SoundRecipe = ({ tone }) => {
  for (const [i, note] of [147, 220, 294, 370, 440].entries()) {
    tone(i * 0.16, {
      from: note,
      seconds: 2.4,
      volume: 0.15,
      wave: 'triangle',
      attack: 0.05,
    })
    tone(i * 0.16, {
      from: note * 1.004,
      seconds: 2.2,
      volume: 0.06,
      wave: 'sawtooth',
      attack: 0.2,
    })
  }
}

export const defeat: SoundRecipe = ({ noise, tone }) => {
  for (const [i, note] of [110, 131, 165].entries())
    tone(i * 0.05, {
      from: note,
      to: [55, 62, 73][i],
      seconds: 2.2,
      volume: 0.2,
      wave: 'triangle',
      attack: 0.03,
    })
  noise(0, { from: 500, to: 60, seconds: 1.4, volume: 0.4 })
}
