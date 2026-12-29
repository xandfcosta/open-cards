/** Tempo de sobra para ler; depois disso, "copiado" já não diz respeito a nada na tela. */
const NOTICE_MS = 4000

export type CopyState = 'ready' | 'copied' | 'failed'

/** Copia o link e conta por `show` como foi. A falha fica na tela, porque pede uma ação da pessoa. */
export const linkCopier = (
  show: (state: CopyState) => void,
  writeText = (text: string) => navigator.clipboard.writeText(text),
): ((link: string) => Promise<void>) => {
  let hiding: ReturnType<typeof setTimeout> | undefined
  return async (link) => {
    clearTimeout(hiding)
    try {
      await writeText(link)
    } catch {
      show('failed')
      return
    }
    show('copied')
    clearTimeout(hiding)
    hiding = setTimeout(() => show('ready'), NOTICE_MS)
  }
}
