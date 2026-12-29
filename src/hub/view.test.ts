import { describe, expect, it } from 'vitest'
import { seededRandom } from '../cards'
import { startMatch } from '../journal'
import * as regicide from '../regicide/engine'
import * as scoundrel from '../scoundrel/engine'
import { firstChoice, type Saved, toHub } from './view'

const nothing: Saved = { scoundrel: null, regicide: null, table: false }
const dungeon = () => startMatch(scoundrel.rules, 'x', seededRandom(1)).moment.state
const castle = () => startMatch(regicide.rulesFor(1), 'x', seededRandom(1)).moment.state

const entry = (saved: Partial<Saved>, id: string) => {
  const found = toHub({ ...nothing, ...saved }).find((game) => game.id === id)
  if (!found) throw new Error(`O hub não mostra ${id}`)
  return found
}
const labels = (saved: Partial<Saved>, id: string) =>
  entry(saved, id).links.map(({ label }) => label)

describe('hub', () => {
  it('volta ao jogo que a pessoa estava vendo, mesmo com outro pela metade', () => {
    const entries = toHub({ ...nothing, scoundrel: dungeon() })
    expect(firstChoice(entries)?.id).toBe('scoundrel')
    expect(firstChoice(entries, 'regicide')?.id).toBe('regicide')
  })

  it('credita quem criou cada jogo', () => {
    expect(entry({}, 'scoundrel').credit).toContain('Zach Gage e Kurt Bieg')
    expect(entry({}, 'regicide').credit).toContain(
      'Paul Abrahams, Luke Badger e Andy Richdale',
    )
  })

  it('sem nada guardado, só oferece começar', () => {
    expect(labels({}, 'scoundrel')).toEqual(['Jogar'])
    expect(labels({}, 'regicide')).toEqual(['Chamar amigos', 'Jogar sozinho'])
    expect(toHub(nothing).map(({ progress }) => progress)).toEqual(['', ''])
  })

  it('conta a vida e as cartas que faltam no Scoundrel, inclusive as da sala', () => {
    const state = { ...dungeon(), health: 14 }
    expect(entry({ scoundrel: state }, 'scoundrel').progress).toBe(
      'Você parou com 14 de vida, e faltam 44 cartas.',
    )
  })

  it('continuar não troca a partida guardada, e começar outra troca', () => {
    const [resume, fresh] = entry({ scoundrel: dungeon() }, 'scoundrel').links
    expect(resume).toMatchObject({ label: 'Continuar', restarts: false })
    expect(fresh).toMatchObject({
      label: 'Nova partida',
      restarts: true,
      confirm: 'Desistir da atual?',
    })
    expect(entry({ regicide: castle() }, 'regicide').links[0]).toMatchObject({
      label: 'Continuar sozinho',
      restarts: false,
    })
  })

  it('tudo que pode ser continuado também pode ser largado, com confirmação', () => {
    const all = toHub({ scoundrel: dungeon(), regicide: castle(), table: true })
    const kept = all.flatMap(({ links }) => links.filter(({ restarts }) => !restarts))
    const fresh = all.flatMap(({ links }) => links.filter(({ confirm }) => confirm))
    expect(fresh.map(({ href }) => href)).toEqual(kept.map(({ href }) => href))
    expect(fresh.every(({ restarts }) => restarts)).toBe(true)
  })

  it('diz em que nobre a partida solo parou', () => {
    expect(entry({ regicide: castle() }, 'regicide').progress).toContain('nobre 1 de 12')
    const last = { ...castle(), castle: [] }
    expect(entry({ regicide: last }, 'regicide').progress).toContain('nobre 12 de 12')
  })

  it('partida encerrada não é oferecida para continuar', () => {
    const lost = { scoundrel: { ...dungeon(), status: 'lost' as const } }
    expect(labels(lost, 'scoundrel')).toEqual(['Jogar'])
    const won = { regicide: { ...castle(), status: 'won' as const } }
    expect(entry(won, 'regicide').links[1]).toMatchObject({
      label: 'Jogar sozinho',
      restarts: true,
    })
  })

  it('a mesa que este navegador conduz vem antes da partida solo', () => {
    const both = { table: true, regicide: castle() }
    expect(labels(both, 'regicide')).toEqual([
      'Voltar à mesa',
      'Nova mesa',
      'Continuar sozinho',
      'Nova partida sozinho',
    ])
    expect(entry(both, 'regicide').progress).toContain('mesa')
  })

  it('só o link que continua uma partida mede quanto dela já passou', () => {
    const done = (saved: Partial<Saved>, id: string) =>
      entry(saved, id).links.map((link) => link.done)
    const half = { ...dungeon(), dungeon: dungeon().dungeon.slice(0, 18) }
    expect(done({ scoundrel: dungeon() }, 'scoundrel')).toEqual([0, undefined])
    expect(done({ scoundrel: half }, 'scoundrel')).toEqual([0.5, undefined])
    const last = { ...castle(), castle: [] }
    expect(done({ regicide: last }, 'regicide')).toEqual([11 / 12, undefined, undefined])
    expect(done({ regicide: last, table: true }, 'regicide')).toEqual([
      undefined,
      undefined,
      11 / 12,
      undefined,
    ])
    expect(done({}, 'regicide')).toEqual([undefined, undefined])
  })

  it('abre no jogo que ficou pela metade, ou no primeiro', () => {
    expect(firstChoice(toHub(nothing))?.id).toBe('scoundrel')
    expect(firstChoice(toHub({ ...nothing, regicide: castle() }))?.id).toBe('regicide')
  })
})
