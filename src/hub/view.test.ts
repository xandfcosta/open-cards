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
    expect(fresh).toMatchObject({ label: 'Nova partida', restarts: true })
    expect(entry({ regicide: castle() }, 'regicide').links[1]).toMatchObject({
      label: 'Continuar sozinho',
      restarts: false,
    })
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

  it('leva de volta à mesa que este navegador conduz', () => {
    expect(labels({ table: true }, 'regicide')[0]).toBe('Voltar à mesa')
  })

  it('abre no jogo que ficou pela metade, ou no primeiro', () => {
    expect(firstChoice(toHub(nothing))?.id).toBe('scoundrel')
    expect(firstChoice(toHub({ ...nothing, regicide: castle() }))?.id).toBe('regicide')
  })
})
