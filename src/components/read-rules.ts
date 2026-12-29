import type { CardFace } from './card-mat'
import type { RuleExample, RuleSection } from './rules-sheet'

interface Reading {
  /** O que entra no lugar de cada {nome}. Vem do motor, para o texto não discordar do jogo. */
  readonly numbers: Readonly<Record<string, number | undefined>>
  /** A carta escrita entre colchetes num exemplo. */
  readonly faceOf: (label: string) => CardFace
  /** Para quem é o texto. Sem isso, os trechos marcados com `only` ficam de fora. */
  readonly audience?: string
}

const ONLY = /<!-- only ([\w ]+) -->\n([\s\S]*?)<!-- end -->\n/g
const EXAMPLE = /^- \[(.+?)\] \*\*(.+?)\*\* (.+)$/
/** Sinais de Markdown que as telas não desenham: apareceriam crus para quem lê. */
const UNREAD = /[*#<>{}[\]`]/

const checked = (text: string): string => {
  if (UNREAD.test(text))
    throw new Error(`As regras têm um trecho que não sei ler: ${text}`)
  return text
}

/** Cada título, exemplo ou parágrafo vira um bloco de uma linha só. */
const blocksOf = (markdown: string): readonly string[] =>
  markdown
    .split(/\n\s*\n|\n(?=- )/)
    .map((block) => block.trim().replace(/\s*\n\s*/g, ' '))
    .filter((block) => block !== '')

/**
 * Lê as regras de um jogo, escritas em Markdown. Só entende o que elas usam: título com `##`,
 * parágrafo, exemplo com carta (`- [5♦] **Título** texto`), número do motor (`{maxHealth}`) e trecho
 * só para alguns leitores (`<!-- only solo -->` até `<!-- end -->`). Qualquer outra coisa é erro.
 */
export const readRules = (
  markdown: string,
  { numbers, faceOf, audience = '' }: Reading,
): readonly RuleSection[] => {
  const text = markdown
    .replace(ONLY, (_all, readers: string, passage: string) =>
      readers.split(' ').includes(audience) ? passage : '',
    )
    .replace(/\{(\w+)\}/g, (_all, name: string) => {
      const number = numbers[name]
      if (number === undefined)
        throw new Error(`As regras citam um número que não existe: ${name}`)
      return String(number)
    })

  const sections: { title: string; text: string[]; examples: RuleExample[] }[] = []
  for (const block of blocksOf(text)) {
    if (block.startsWith('## ')) {
      sections.push({ title: checked(block.slice(3)), text: [], examples: [] })
      continue
    }
    const section = sections.at(-1)
    if (!section) throw new Error('As regras precisam começar por um título')
    const [, label, title, explanation] = EXAMPLE.exec(block) ?? []
    if (label && title && explanation) {
      section.examples.push({
        face: faceOf(label),
        title: checked(title),
        text: checked(explanation),
      })
      continue
    }
    // Na tela, os exemplos ficam depois do texto da seção.
    if (section.examples.length > 0)
      throw new Error(`Este parágrafo precisa vir antes dos exemplos: ${block}`)
    section.text.push(checked(block))
  }
  return sections
}
