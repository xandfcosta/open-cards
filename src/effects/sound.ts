/** Todos os sons são sintetizados na hora: nenhum arquivo para baixar. */
const MUTED_KEY = 'sound:muted'
const ECHO_SECONDS = 1.3
/** O ganho exponencial não chega a zero. */
const SILENCE = 0.0001

interface Tone {
  readonly from: number
  readonly to?: number
  readonly seconds: number
  readonly volume: number
  readonly wave?: OscillatorType
  readonly attack?: number
}

interface Noise {
  readonly from: number
  readonly to?: number
  readonly seconds: number
  readonly volume: number
  readonly filter?: BiquadFilterType
  readonly focus?: number
  readonly attack?: number
}

/** Com o que se faz um som. `at` é em segundos, a partir do começo dele. */
export interface SoundDesk {
  tone(at: number, tone: Tone): void
  noise(at: number, noise: Noise): void
  metal(at: number, pitch: number, seconds: number, volume: number): void
}

/** `force` vai de 0 a 1 e diz a força do que aconteceu. */
export type SoundRecipe = (desk: SoundDesk, force: number) => void

let context: AudioContext | null = null
let output: AudioNode | null = null
let muted = localStorage.getItem(MUTED_KEY) === '1'

const whiteNoise = (ctx: AudioContext, length: number, channels: number) => {
  const buffer = ctx.createBuffer(channels, length, ctx.sampleRate)
  for (let channel = 0; channel < channels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1
  }
  return buffer
}

/** Eco de pedra: ruído que morre em pouco mais de um segundo. */
const stoneEcho = (ctx: AudioContext): ConvolverNode => {
  const length = Math.ceil(ctx.sampleRate * ECHO_SECONDS)
  const buffer = whiteNoise(ctx, length, 2)
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++)
      samples[i] = (samples[i] ?? 0) * (1 - i / length) ** 3.5
  }
  const echo = ctx.createConvolver()
  echo.buffer = buffer
  return echo
}

const connectOutput = (ctx: AudioContext): AudioNode => {
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.ratio.value = 8
  const master = ctx.createGain()
  master.gain.value = 0.8
  const wet = ctx.createGain()
  wet.gain.value = 0.35
  const dry = ctx.createGain()
  dry.connect(master)
  dry.connect(wet).connect(stoneEcho(ctx)).connect(master)
  master.connect(limiter).connect(ctx.destination)
  return dry
}

const envelope = (
  ctx: AudioContext,
  start: number,
  { volume, seconds, attack = 0.004 }: Tone | Noise,
): GainNode => {
  const node = ctx.createGain()
  node.gain.setValueAtTime(SILENCE, start)
  node.gain.exponentialRampToValueAtTime(volume, start + attack)
  node.gain.exponentialRampToValueAtTime(SILENCE, start + seconds)
  return node
}

const deskAt = (ctx: AudioContext, out: AudioNode, now: number): SoundDesk => {
  const tone: SoundDesk['tone'] = (at, sound) => {
    const { from, to = from, seconds, wave = 'sine' } = sound
    const start = now + at
    const source = ctx.createOscillator()
    source.type = wave
    source.frequency.setValueAtTime(from, start)
    source.frequency.exponentialRampToValueAtTime(to, start + seconds)
    source.connect(envelope(ctx, start, sound)).connect(out)
    source.start(start)
    source.stop(start + seconds + 0.02)
  }
  return {
    tone,
    noise: (at, sound) => {
      const { from, to = from, seconds, filter = 'lowpass', focus = 0.8 } = sound
      const start = now + at
      const source = ctx.createBufferSource()
      source.buffer = whiteNoise(ctx, Math.ceil(ctx.sampleRate * seconds), 1)
      const band = ctx.createBiquadFilter()
      band.type = filter
      band.Q.value = focus
      band.frequency.setValueAtTime(from, start)
      band.frequency.exponentialRampToValueAtTime(to, start + seconds)
      source
        .connect(band)
        .connect(envelope(ctx, start, sound))
        .connect(out)
      source.start(start)
    },
    metal: (at, pitch, seconds, volume) => {
      for (const [i, ratio] of [1, 1.52, 2.17, 2.94, 4.1].entries())
        tone(at, {
          from: pitch * ratio,
          seconds: seconds / (1 + i * 0.35),
          volume: volume / (1 + i * 0.8),
        })
    },
  }
}

const unlock = () => {
  if (!context) {
    context = new AudioContext()
    output = connectOutput(context)
  }
  if (context.state === 'suspended') void context.resume()
}

/** O navegador só libera som depois de um toque ou de uma tecla. Devolve a função que desliga. */
export const unlockSoundOnGesture = (): (() => void) => {
  const listening = new AbortController()
  for (const gesture of ['pointerdown', 'keydown'])
    addEventListener(gesture, unlock, { capture: true, signal: listening.signal })
  return () => listening.abort()
}

export const playSound = (recipe: SoundRecipe, force = 0): void => {
  if (muted || !context || !output || context.state !== 'running') return
  recipe(deskAt(context, output, context.currentTime + 0.005), force)
}

export const isMuted = (): boolean => muted

export const toggleMuted = (): boolean => {
  muted = !muted
  localStorage.setItem(MUTED_KEY, muted ? '1' : '0')
  return muted
}
