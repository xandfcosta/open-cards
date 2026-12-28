/**
 * Sequências de animação com pausa e cancelamento. O relógio é o das animações do navegador, então
 * uma espera e um movimento pausam juntos e andam no mesmo passo.
 */
export interface Timeline {
  /** Roda daqui a `ms` milissegundos, ou já, se for zero. Devolve a função que desiste. */
  after(ms: number, run: () => void): () => void
  play(
    el: Element,
    frames: Keyframe[],
    options: KeyframeAnimationOptions,
    onEnd?: () => void,
  ): void
  pause(): void
  resume(): void
  /** Desiste de tudo o que ainda não terminou. */
  clear(): void
}

export const createTimeline = (): Timeline => {
  const running = new Set<Animation>()
  let paused = false

  const follow = (animation: Animation, onEnd?: () => void) => {
    running.add(animation)
    if (paused) animation.pause()
    animation.onfinish = () => {
      running.delete(animation)
      onEnd?.()
    }
  }

  const drop = (animation: Animation) => {
    running.delete(animation)
    animation.cancel()
  }

  return {
    after: (ms, run) => {
      if (ms <= 0) {
        run()
        return () => {}
      }
      // Uma animação sem alvo serve de espera.
      const wait = new Animation(new KeyframeEffect(null, null, ms))
      wait.play()
      follow(wait, run)
      return () => drop(wait)
    },
    play: (el, frames, options, onEnd) => follow(el.animate(frames, options), onEnd),
    pause: () => {
      paused = true
      for (const animation of running) animation.pause()
    },
    resume: () => {
      paused = false
      for (const animation of running) animation.play()
    },
    clear: () => {
      for (const animation of [...running]) drop(animation)
    },
  }
}
