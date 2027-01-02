import { encode } from 'uqr'

/** Margem clara em volta do código, em quadrados. Ela fica dentro de um fundo já claro. */
const BORDER = 3

/**
 * Do mais resistente a um estrago ao que cabe mais. O `Q` fica por último: ele só entra porque o
 * leitor falha sempre com um dos tamanhos, e trocar de nível troca o tamanho.
 */
export const LEVELS = ['M', 'L', 'Q'] as const

export interface ImageCode {
  /** Quantos quadrados o código tem de lado, já com a margem. */
  readonly size: number
  readonly rows: readonly (readonly boolean[])[]
}

export const codeOf = (bytes: Uint8Array, level: (typeof LEVELS)[number]): ImageCode => {
  const { size, data } = encode([...bytes], { ecc: level, border: BORDER })
  return { size, rows: data }
}

/** Uma foto de câmera tem muito mais pixels do que o código precisa, e a leitura travaria a tela. */
const LONGEST = 2000
/** O código fica borrado num tamanho e nítido em outro, conforme a imagem foi reduzida no caminho. */
const SCALES = [1, 0.75, 0.5, 1.5]

/** Os bytes do código que houver na imagem, ou `null`. O leitor só é baixado na primeira vez. */
export const readImageCode = async (
  image: ImageBitmap | HTMLCanvasElement,
): Promise<Uint8Array | null> => {
  const { default: read } = await import('jsqr')
  const fit = Math.min(1, LONGEST / Math.max(image.width, image.height))
  for (const scale of SCALES) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * fit * scale)
    canvas.height = Math.round(image.height * fit * scale)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context || canvas.width === 0 || canvas.height === 0) return null
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    const found = read(data, canvas.width, canvas.height, {
      inversionAttempts: 'dontInvert',
    })
    if (found?.binaryData.length) return Uint8Array.from(found.binaryData)
  }
  return null
}
