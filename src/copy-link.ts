/** Tempo de sobra para ler; depois disso, "copiado" já não diz respeito a nada na tela. */
const NOTICE_MS = 4000

/**
 * Copia o link e avisa por `show`, que recebe '' quando o aviso deve sumir. A falha fica na
 * tela, porque pede uma ação da pessoa.
 */
export const linkCopier = (
  show: (notice: string) => void,
  writeText = (text: string) => navigator.clipboard.writeText(text),
): ((link: string) => Promise<void>) => {
  let hiding: ReturnType<typeof setTimeout> | undefined
  return async (link) => {
    clearTimeout(hiding)
    try {
      await writeText(link)
    } catch {
      show('Não deu para copiar. Selecione o link e copie à mão.')
      return
    }
    show('Link copiado.')
    clearTimeout(hiding)
    hiding = setTimeout(() => show(''), NOTICE_MS)
  }
}
