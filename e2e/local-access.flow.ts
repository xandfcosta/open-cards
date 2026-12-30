import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import { openPage, PHONE } from './browser'
import { inviteOf, sit } from './regicide-room'

/** A conexão direta leva uns 25 s para desistir, depois do encontro. */
const FAILURE = { timeout: 90_000 }

const ANDROID =
  'Mozilla/5.0 (Linux; Android 17; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36'

/**
 * Um celular em que o Android fecha a rede local ao navegador: a conexão direta não acha caminho até a
 * pessoa aceitar o pedido, que só uma chamada a um endereço local abre.
 */
const openPhone = async (answer: PermissionState): Promise<Page> => {
  const page = await openPage('', { viewport: PHONE, userAgent: ANDROID })
  await page.addInitScript((reply) => {
    const KEY = 'test:local-network'
    const permission = Object.assign(new EventTarget(), {
      state: localStorage.getItem(KEY) ?? 'prompt',
    })
    const query = navigator.permissions.query.bind(navigator.permissions)
    navigator.permissions.query = async (descriptor) =>
      (descriptor.name as string) === 'local-network'
        ? (permission as unknown as PermissionStatus)
        : query(descriptor)

    const call = window.fetch.bind(window)
    window.fetch = async (input, init) => {
      if (!String(input).startsWith('http://192.168.')) return call(input, init)
      permission.state = reply
      localStorage.setItem(KEY, reply)
      permission.dispatchEvent(new Event('change'))
      throw new TypeError('Failed to fetch')
    }

    // Só com retransmissão, que o jogo não tem, nenhum caminho entre os aparelhos existe.
    const Connection = window.RTCPeerConnection
    window.RTCPeerConnection = class extends Connection {
      constructor(setup?: RTCConfiguration) {
        const isOpen = permission.state === 'granted'
        super(isOpen ? setup : { ...setup, iceTransportPolicy: 'relay' })
      }
    }
  }, answer)
  return page
}

const help = (page: Page) => page.locator('.lobby local-access-help > div')

it('o celular sem acesso à rede local pede a permissão e entra na mesa', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const guest = await openPhone('granted')
  await guest.goto(await inviteOf(host))

  const allow = guest.locator('.lobby >> text=Permitir conexão pelo Wi-Fi')
  await allow.waitFor(FAILURE)
  await help(host).waitFor(FAILURE)
  await expect.poll(() => host.locator('.lobby').textContent()).toContain('Alguém tentou')
  // Quem já pode pedir não precisa tentar de novo, e o computador não tem o que liberar.
  for (const page of [guest, host])
    expect(await page.locator('.lobby >> text=Tentar de novo').isVisible()).toBe(false)

  await allow.click()
  await sit(guest, 'Bia')
  await host.locator('.seats', { hasText: 'Bia' }).waitFor(FAILURE)
  await expect.poll(() => help(host).isVisible()).toBe(false)
  await expect.poll(() => help(guest).isVisible()).toBe(false)
})

it('quem negou a permissão vê onde liberá-la', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const guest = await openPhone('denied')
  await guest.goto(await inviteOf(host))

  await guest.locator('.lobby >> text=Permitir conexão pelo Wi-Fi').click(FAILURE)
  await expect.poll(() => help(guest).textContent()).toContain('Dispositivos próximos')
  await guest.locator('.lobby >> text=Tentar de novo').waitFor()
})
