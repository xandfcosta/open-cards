import { codeOf, type ImageCode, LEVELS, readImageCode } from '../image-code'
import type { Foe } from '../match-summary'
import type { PastGame } from './past-game'

const WIDTH = 1080
const HEIGHT = 1350
const EDGE = 60
const INNER = WIDTH - 2 * EDGE

const PAPER = '#f6efe2'
/** Um código comum cabe no canto. O de uma partida longa cresce, para os quadrados não encolherem. */
const CODE_SIDE = 430
const CODE_LIMIT = 620
/** O que os números e o convite ocupam ao lado do código. */
const FACTS_HEIGHT = 440
const SMALLEST_DOT = 5

const INVITATION = 'Abra esta imagem no Open Cards e reveja a partida'

const DISPLAY = '"Big Shoulders Display"'
const TEXT = '"Schibsted Grotesk Variable"'

/** O que a imagem toma emprestado da tela: as cores do jogo e os desenhos que já estão nela. */
export interface PosterLook {
  readonly game: string
  readonly fire: string
  readonly ink: string
  readonly bone: string
  readonly light: string
  readonly figure: SVGSVGElement
  /** O contorno de cada naipe, num quadro de 24 por 24. */
  readonly suits: ReadonlyMap<string, string>
}

type Brush = CanvasRenderingContext2D

const loadFonts = () =>
  Promise.all(
    [`900 99px ${DISPLAY}`, `500 30px ${TEXT}`, `700 30px ${TEXT}`].map((font) =>
      document.fonts.load(font),
    ),
  )

/** Fora da página o desenho perde o CSS, então as cores vão dentro dele. */
const pictureOf = async ({ figure, ink, light }: PosterLook, side: number) => {
  const svg = figure.cloneNode(true) as SVGSVGElement
  const style = document.createElementNS(svg.namespaceURI, 'style')
  style.textContent = `svg{fill:${ink}}.lit{fill:${light}}.line{fill:none;stroke:${ink}}.lit-line{fill:none;stroke:${light}}`
  svg.prepend(style)
  svg.setAttribute('width', String(side))
  svg.setAttribute('height', String(side))
  const picture = new Image()
  picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
  await picture.decode()
  return picture
}

const write = (
  brush: Brush,
  text: string,
  [x, y]: readonly [number, number],
  font: string,
  color: string,
) => {
  brush.font = font
  brush.fillStyle = color
  brush.fillText(text, x, y)
}

const linesOf = (brush: Brush, text: string, width: number): string[] => {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1) ?? ''} ${word}`.trim()
    if (lines.length > 0 && brush.measureText(longer).width <= width)
      lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

const drawCode = (brush: Brush, { size, rows }: ImageCode, ink: string): number => {
  // Quadrados de pixels inteiros: meio pixel já borraria o código.
  const roomy = Math.max(Math.floor(CODE_SIDE / size), SMALLEST_DOT)
  const dot = Math.min(roomy, Math.floor(CODE_LIMIT / size))
  const side = dot * size
  const left = WIDTH - EDGE - side
  const top = HEIGHT - EDGE - side
  brush.fillStyle = PAPER
  brush.beginPath()
  brush.roundRect(left, top, side, side, 10)
  brush.fill()
  brush.fillStyle = ink
  for (const [y, row] of rows.entries())
    for (const [x, dark] of row.entries())
      if (dark) brush.fillRect(left + x * dot, top + y * dot, dot, dot)
  return side
}

/** Os três primeiros números e o convite, ao lado do código. */
const drawFacts = (
  brush: Brush,
  { summary }: PastGame,
  { bone, fire }: PosterLook,
  width: number,
) => {
  const bottom = HEIGHT - EDGE
  brush.font = `700 30px ${TEXT}`
  const invitation = linesOf(brush, INVITATION, width)
  for (const [index, line] of invitation.toReversed().entries())
    write(brush, line, [EDGE, bottom - 8 - index * 38], `700 30px ${TEXT}`, fire)
  let y = bottom - invitation.length * 38 - 20
  for (const { name, value } of summary.facts.slice(0, 3).toReversed()) {
    write(brush, name, [EDGE, y], `500 28px ${TEXT}`, bone)
    write(brush, value, [EDGE, y - 32], `900 68px ${DISPLAY}`, bone)
    y -= 112
  }
}

const drawCurve = (
  brush: Brush,
  { summary }: PastGame,
  { bone, fire, ink }: PosterLook,
  bottom: number,
): number => {
  const { curve, curveName, curveEnd, curveTop } = summary
  const height = 140
  const left = EDGE + 46
  const base = bottom - 52
  write(brush, `${curveName}. ${curveEnd}`, [EDGE, bottom - 4], `500 30px ${TEXT}`, bone)
  write(brush, curveTop, [EDGE, base - height + 20], `500 26px ${TEXT}`, bone)
  write(brush, '0', [EDGE, base], `500 26px ${TEXT}`, bone)
  const points = curve.map((value, index) => ({
    x: left + (index / Math.max(1, curve.length - 1)) * (WIDTH - EDGE - 12 - left),
    y: base - value * height,
  }))
  const line = new Path2D()
  for (const { x, y } of points) line.lineTo(x, y)
  const area = new Path2D(line)
  area.lineTo(points.at(-1)?.x ?? left, base)
  area.lineTo(left, base)
  brush.globalAlpha = 0.35
  brush.fillStyle = fire
  brush.fill(area)
  brush.globalAlpha = 1
  brush.fillStyle = bone
  brush.fillRect(left, base, WIDTH - EDGE - left, 2)
  brush.strokeStyle = fire
  brush.lineWidth = 7
  brush.lineJoin = 'round'
  brush.stroke(line)
  const last = points.at(-1)
  if (last) {
    brush.beginPath()
    brush.arc(last.x, last.y, 12, 0, 2 * Math.PI)
    brush.fillStyle = bone
    brush.strokeStyle = ink
    brush.lineWidth = 5
    brush.fill()
    brush.stroke()
  }
  return base - height - 34
}

const drawFoe = (
  brush: Brush,
  { rank, suit, light, fallen }: Foe,
  { ink, bone, suits }: PosterLook,
  [x, y, width, height]: readonly [number, number, number, number],
) => {
  brush.globalAlpha = fallen ? 1 : 0.45
  brush.beginPath()
  brush.roundRect(x, y, width, height, 8)
  brush.fillStyle = light
  brush.strokeStyle = bone
  brush.lineWidth = 3
  if (fallen) brush.fill()
  else brush.stroke()
  const color = fallen ? ink : bone
  brush.textAlign = 'center'
  write(brush, rank, [x + width / 2, y + 46], `900 48px ${DISPLAY}`, color)
  brush.textAlign = 'left'
  brush.save()
  brush.translate(x + width / 2 - 13, y + 56)
  brush.scale(26 / 24, 26 / 24)
  brush.fill(new Path2D(suits.get(suit)))
  brush.restore()
  brush.globalAlpha = 1
}

const drawFoes = (
  brush: Brush,
  foes: readonly Foe[],
  look: PosterLook,
  bottom: number,
): number => {
  if (foes.length === 0) return bottom
  const gap = 10
  const width = (INNER - gap * (foes.length - 1)) / foes.length
  const height = 94
  for (const [index, foe] of foes.entries())
    drawFoe(brush, foe, look, [
      EDGE + index * (width + gap),
      bottom - height,
      width,
      height,
    ])
  return bottom - height - 30
}

const drawScene = (
  brush: Brush,
  { light, ink }: PosterLook,
  picture: HTMLImageElement,
  textTop: number,
) => {
  brush.fillStyle = light
  brush.fillRect(0, 0, WIDTH, HEIGHT)
  const glow = brush.createRadialGradient(WIDTH / 2, 400, 0, WIDTH / 2, 400, 950)
  glow.addColorStop(0, `${ink}00`)
  glow.addColorStop(0.4, `${ink}80`)
  glow.addColorStop(1, `${ink}e6`)
  brush.fillStyle = glow
  brush.fillRect(0, 0, WIDTH, HEIGHT)
  brush.drawImage(picture, (WIDTH - picture.width) / 2, 40)
  const shade = brush.createLinearGradient(0, textTop - 260, 0, textTop + 130)
  shade.addColorStop(0, `${ink}00`)
  shade.addColorStop(1, ink)
  brush.fillStyle = shade
  brush.fillRect(0, textTop - 260, WIDTH, HEIGHT)
}

/** A frase ocupa a largura toda, no maior tamanho em que cabe numa linha. */
const headlineFont = (brush: Brush, text: string) => {
  brush.font = `900 100px ${DISPLAY}`
  const size = Math.min(170, Math.floor((INNER / brush.measureText(text).width) * 100))
  return { size, font: `900 ${size}px ${DISPLAY}` }
}

const draw = (
  past: PastGame,
  look: PosterLook,
  picture: HTMLImageElement,
  code: ImageCode,
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const brush = canvas.getContext('2d')
  if (!brush) throw new Error('O navegador não deixou desenhar a imagem')
  // O texto é medido de baixo para cima, e a cena é pintada antes dele: por isso as duas passadas.
  const layOut = () => {
    const side = drawCode(brush, code, look.ink)
    drawFacts(brush, past, look, INNER - side - 40)
    const aboveCurve = drawCurve(
      brush,
      past,
      look,
      HEIGHT - EDGE - Math.max(side, FACTS_HEIGHT) - 40,
    )
    const aboveFoes = drawFoes(brush, past.summary.foes, look, aboveCurve)
    const { size, font } = headlineFont(brush, past.headline)
    write(brush, past.headline, [EDGE - 4, aboveFoes - 6], font, look.bone)
    return aboveFoes - size
  }
  drawScene(brush, look, picture, layOut())
  write(brush, look.game, [EDGE, 104], `900 62px ${DISPLAY}`, look.bone)
  layOut()
  return canvas
}

const same = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length && one.every((byte, index) => byte === other[index])

/**
 * O cartaz de uma partida, com ela inteira no código do canto. A imagem só sai daqui depois de ser
 * lida de volta: uma que não abre enganaria quem a recebesse.
 */
export const matchImage = async (
  past: PastGame,
  bytes: Uint8Array,
  look: PosterLook,
): Promise<Blob> => {
  await loadFonts()
  const picture = await pictureOf(look, 860)
  for (const level of LEVELS) {
    const canvas = draw(past, look, picture, codeOf(bytes, level))
    const read = await readImageCode(canvas)
    if (!read || !same(read, bytes)) continue
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
    if (blob) return blob
  }
  throw new Error('Nenhum código desta partida pôde ser lido de volta')
}
