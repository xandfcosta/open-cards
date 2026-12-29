import { describe, expect, it, vi } from 'vitest'
import type { HostStatus } from './host-room'
import { mark, readMessages } from './message-format'

const reading = (format: number) => {
  const messages: unknown[] = []
  const statuses: HostStatus[] = []
  const reader = readMessages<{ text: string }>({
    format,
    onMessage: (message) => void messages.push(message),
    onStatus: (status) => void statuses.push(status),
  })
  return { ...reader, messages, statuses }
}

describe('formato das mensagens', () => {
  it('entrega a mensagem como foi escrita', () => {
    const { receive, messages, statuses } = reading(2)
    receive(mark({ text: 'oi' }, 2))
    expect(messages).toEqual([{ text: 'oi' }])
    expect(statuses).toEqual([])
  })

  it('sem formato, é das versões que ainda não o mandavam', () => {
    const first = reading(1)
    first.receive({ text: 'oi' })
    expect(first.messages).toEqual([{ text: 'oi' }])
    const second = reading(2)
    second.receive({ text: 'oi' })
    expect(second.statuses).toEqual(['older-version'])
  })

  it('não entrega o que não sabe ler, e diz quem precisa atualizar', () => {
    const { receive, messages, statuses } = reading(2)
    receive(mark({ text: 'oi' }, 3))
    receive(mark({ text: 'oi' }, 1))
    expect(messages).toEqual([])
    expect(statuses).toEqual(['newer-version', 'older-version'])
  })

  it('a ligação boa não esconde a diferença, e a versão certa a encerra', () => {
    const { receive, onStatus, statuses, messages } = reading(1)
    receive(mark({ text: 'oi' }, 2))
    onStatus('live')
    onStatus('host-away')
    expect(statuses).toEqual(['newer-version', 'newer-version', 'host-away'])
    receive(mark({ text: 'voltei' }, 1))
    onStatus('live')
    expect(statuses.slice(3)).toEqual(['live', 'live'])
    expect(messages).toEqual([{ text: 'voltei' }])
  })

  it.each([undefined, null, 'texto', 3])('ignora %s', (broken) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { receive, messages, statuses } = reading(1)
    receive(broken)
    expect([messages, statuses]).toEqual([[], []])
    expect(error).toHaveBeenCalledOnce()
    error.mockRestore()
  })
})
