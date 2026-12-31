import { describe, expect, it } from 'vitest'
import { pathIn, pathTo, readConnections } from './connection'

const host = (address = '') => ({ type: 'host', address })
const seenOutside = (address = '') => ({ type: 'srflx', address })

describe('caminho da conexão', () => {
  const between = (
    local: ReturnType<typeof host>,
    remote: ReturnType<typeof host>,
    here = [local.address],
  ) => pathTo(remote, local.type, here)
  const unrecognized = (address = '') => ({ type: 'prflx', address })

  it('reconhece a mesma rede pelo endereço interno', () => {
    expect(between(host('192.168.0.10'), host('192.168.0.20'))).toBe('local')
    expect(between(host(), host('172.20.10.2'))).toBe('local')
    expect(between(host('10.0.0.2'), unrecognized('10.0.0.3'))).toBe('local')
  })

  it('com os endereços escondidos, olha se algum roteador os trocou', () => {
    expect(between(host(), host())).toBe('local')
    expect(between(host(), host('4f2c.local'))).toBe('local')
    expect(between(host(), unrecognized())).toBe('local')
    expect(between(seenOutside(), unrecognized())).toBe('internet')
    expect(between(host(), seenOutside())).toBe('internet')
  })

  it('no IPv6, compara a rede dos dois', () => {
    const here = ['', '192.168.0.10', '2804:14c:0:1::a']
    expect(between(host(), host('2804:14c::1:0:0:0:b'), here)).toBe('local')
    expect(between(host(), seenOutside('2804:14c:0:1::b'), here)).toBe('local')
    expect(between(host(), host('2804:14c:0:2::b'), here)).toBe('internet')
    expect(between(host(), host('2804:14c:0:1::b'))).toBe('unknown')
  })

  it('reconhece a internet', () => {
    expect(between(host('192.168.0.10'), seenOutside('203.0.113.7'))).toBe('internet')
    expect(between(host('192.168.0.10'), host('172.32.0.1'))).toBe('internet')
  })

  it('não afirma o que o navegador não mostra', () => {
    // Uma VPN: os dois podem estar em cidades diferentes.
    expect(between(host('100.90.1.1'), host('100.101.2.2'))).toBe('unknown')
    expect(pathIn([])).toBe('unknown')
  })

  const sides = [
    { id: 'aqui', type: 'local-candidate', candidateType: 'host', address: null },
    {
      id: 'lá',
      type: 'remote-candidate',
      candidateType: 'srflx',
      address: '203.0.113.7',
    },
    { id: 'perto', type: 'remote-candidate', candidateType: 'host', address: null },
  ]
  const pairs = [
    { id: 'par-1', localCandidateId: 'aqui', remoteCandidateId: 'perto' },
    { id: 'par-2', localCandidateId: 'aqui', remoteCandidateId: 'lá' },
  ].map((pair) => ({ ...pair, type: 'candidate-pair' }))

  it('lê o par em uso, e não outro que também funcionaria', () => {
    const transport = { id: 't', type: 'transport', selectedCandidatePairId: 'par-2' }
    expect(pathIn([...pairs, ...sides, transport])).toBe('internet')
    const marked = pairs.map((pair) => ({ ...pair, selected: pair.id === 'par-2' }))
    expect(pathIn([...marked, ...sides])).toBe('internet')
  })
})

describe('medidas que chegam pela rede', () => {
  it('lê o que quem conduz a mesa enviou', () => {
    const sent = new Map([['Bia', { path: 'local', ms: 12 }]])
    expect(readConnections(JSON.parse(JSON.stringify([...sent])))).toEqual(sent)
  })

  it('deixa de fora o que não dá para mostrar, sem perder o resto', () => {
    const good = ['Bia', { path: 'local', ms: 12 }]
    const bad = [null, 'Ana', ['Ana'], ['Ana', null], [1, good[1]]]
    const odd = [
      ['Ana', { path: 'satélite', ms: 3 }],
      ['Ana', { path: 'local', ms: '3' }],
    ]
    expect([...readConnections([...bad, ...odd, good])]).toEqual([good])
    expect(readConnections(undefined).size).toBe(0)
  })
})
