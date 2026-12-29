import { encode } from 'uqr'

/** Quatro quadrados claros em volta: sem essa margem, a câmera não acha o código. */
export const MARGIN = 4

export interface QrShape {
  /** Quantos quadrados o código tem de lado, já com a margem. */
  readonly size: number
  /** O `d` de um `path` com todos os quadrados escuros. */
  readonly path: string
}

/** O desenho do código que leva a `link`, feito aqui mesmo: o endereço dá acesso à sala. */
export const qrShape = (link: string): QrShape => {
  // Na tela nada se rasga: a correção mínima deixa os quadrados maiores, e mais fáceis de ler.
  const { size, data } = encode(link, { ecc: 'L', border: MARGIN })
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
  return { size, path }
}
