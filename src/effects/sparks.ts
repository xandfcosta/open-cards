import { calm } from './calm'

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  readonly fade: number
  readonly radius: number
  readonly color: string
  readonly weight: number
}

export interface Point {
  readonly x: number
  readonly y: number
}

export interface Sparks {
  burst(at: Point, count: number, color: string): void
  stop(): void
}

const EMBERS_PER_SECOND = 2.2

const ember = (): Spark => ({
  x: Math.random() * innerWidth,
  y: innerHeight + 10,
  vx: (Math.random() - 0.5) * 12,
  vy: -18 - Math.random() * 26,
  life: 1,
  fade: 0.08 + Math.random() * 0.08,
  radius: 1 + Math.random() * 1.3,
  color: '#f39a3d',
  weight: 0,
})

const flying = ({ x, y }: Point, color: string): Spark => {
  const angle = Math.random() * Math.PI * 2
  const speed = 90 + Math.random() * 380
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - 90,
    life: 1,
    fade: 1.6 + Math.random() * 1.6,
    radius: 1.5 + Math.random() * 2.5,
    color,
    weight: 700,
  }
}

/** Brasas no ar e estouros de faísca, num canvas só do tamanho da janela. */
export const startSparks = (canvas: HTMLCanvasElement): Sparks => {
  const pen = canvas.getContext('2d')
  let sparks: Spark[] = []
  let last = performance.now()
  let frame = 0

  const resize = () => {
    const density = Math.min(2, devicePixelRatio)
    canvas.width = innerWidth * density
    canvas.height = innerHeight * density
    pen?.setTransform(density, 0, 0, density, 0, 0)
  }

  const step = (now: number) => {
    frame = requestAnimationFrame(step)
    const seconds = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!pen) return
    pen.clearRect(0, 0, innerWidth, innerHeight)
    if (!calm.matches && Math.random() < seconds * EMBERS_PER_SECOND) sparks.push(ember())
    sparks = sparks.filter((spark) => {
      spark.life -= spark.fade * seconds
      return spark.life > 0 && spark.y > -20
    })
    for (const spark of sparks) {
      spark.vy += spark.weight * seconds
      spark.x += spark.vx * seconds
      spark.y += spark.vy * seconds
      pen.globalAlpha = Math.min(1, spark.life * 1.4)
      pen.fillStyle = spark.color
      pen.beginPath()
      pen.arc(spark.x, spark.y, spark.radius, 0, Math.PI * 2)
      pen.fill()
    }
  }

  resize()
  addEventListener('resize', resize)
  frame = requestAnimationFrame(step)
  return {
    burst: (at, count, color) => {
      if (calm.matches) return
      for (let i = 0; i < count; i++) sparks.push(flying(at, color))
    },
    stop: () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', resize)
    },
  }
}
