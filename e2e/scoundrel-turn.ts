import type { Page } from 'playwright-core'
import { expect } from 'vitest'

/**
 * Toca na escolha que mais ajuda a vida. A carta só responde depois de chegar ao lugar, então
 * insiste até a jogada valer.
 */
export const playBest = async (page: Page): Promise<void> => {
  const tap = () =>
    page.evaluate(() => {
      const gain = (button: Element) =>
        Number(button.querySelector('b')?.textContent?.replace('−', '-') ?? 0)
      const plays = () => window.inspection.matches.at(-1)?.journal.entries.length
      const before = plays()
      const [best] = [
        ...document.querySelectorAll<HTMLButtonElement>('table-card.playable button'),
      ].sort((a, b) => gain(b) - gain(a))
      best?.click()
      return plays() !== before
    })
  await expect.poll(tap).toBe(true)
}
