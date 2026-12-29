import {
  type Browser,
  type BrowserContextOptions,
  chromium,
  type Page,
} from 'playwright-core'
import { afterEach, expect, inject } from 'vitest'
import type { Match } from '../src/journal'
import type { TableUpdate } from '../src/regicide/table'

declare global {
  interface Window {
    readonly inspection: {
      readonly matches: readonly Match<unknown, unknown, unknown>[]
      readonly received: readonly TableUpdate[]
    }
  }
}

export const PHONE = { width: 390, height: 844 }
export const DESKTOP = { width: 1280, height: 800 }

/** Os servidores de encontro são de terceiros: um fora do ar não é erro do jogo. */
const OUTSIDE = /WebSocket connection to/

const browsers: Browser[] = []
const errors: string[] = []

/**
 * Abre um navegador novo, com armazenamento próprio, como se fosse outro aparelho. O endereço é
 * relativo ao servidor dos fluxos.
 */
export const openPage = async (
  address = '',
  options: BrowserContextOptions = { viewport: PHONE },
): Promise<Page> => {
  const browser = await chromium.launch({
    executablePath: import.meta.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  })
  browsers.push(browser)
  const page = await browser.newPage(options)
  page.on('pageerror', ({ message }) => errors.push(message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !OUTSIDE.test(message.text()))
      errors.push(message.text())
  })
  await page.goto(new URL(address, inject('url')).href)
  return page
}

afterEach(async () => {
  await Promise.all(browsers.splice(0).map((browser) => browser.close()))
  expect(errors.splice(0)).toEqual([])
})

/** A partida que este navegador conduz. */
export const matchOf = async <State>(page: Page) => {
  await page.waitForFunction(() => window.inspection?.matches.length > 0)
  return page.evaluate(() => {
    const match = window.inspection.matches.at(-1)
    if (!match) throw new Error('Nenhuma partida aberta')
    const { journal, moment } = match
    return {
      id: journal.id,
      plays: journal.entries.length - 1,
      last: journal.entries.at(-1),
      state: moment.state,
    }
  }) as Promise<{ id: string; plays: number; last: unknown; state: State }>
}

/** Larga a partida pelo menu, com os dois toques que ele pede. */
export const giveUp = async (page: Page): Promise<void> => {
  await page.click('.menu-button')
  const button = page.locator('dialog.menu .give-up')
  await button.click()
  await expect.poll(() => button.textContent()).toContain('Desistir mesmo?')
  await button.click()
}

export const overflows = (page: Page): Promise<boolean> =>
  page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
