import './duel-plate.css'
import { rocket } from '../vendor/datastar-rocket.js'

export interface DuelPlateElement extends HTMLElement {
  attack: number
  /** O ataque sem nenhum escudo. */
  fullAttack: number
  health: number
  fullHealth: number
  /** Quanto de vida a jogada em vista tiraria. */
  strike: number
}

/** O que a jogada em vista faria com a vida, ou vazio se não faria nada. */
const forecast = (health: number, strike: number): string => {
  if (strike <= 0) return ''
  return strike >= health ? 'cai' : `fica ${health - strike}`
}

/**
 * O ataque e a vida de um adversário, com o mesmo peso. O atributo `threatening` põe o ataque em
 * destaque.
 */
rocket('duel-plate', {
  mode: 'light',
  props: ({ number }) => ({
    attack: number,
    fullAttack: number.default(1),
    health: number,
    fullHealth: number.default(1),
    strike: number,
  }),
  setup: ({ host, props, observeProps }) => {
    const measure = () => {
      const { attack, fullAttack, health, fullHealth, strike } = props
      const after = Math.max(0, health - strike)
      host.style.setProperty('--attack', String(attack / fullAttack))
      host.style.setProperty('--health', String(health / fullHealth))
      host.style.setProperty('--after', String(after / fullHealth))
    }
    observeProps(measure)
    measure()
  },
  render: ({ html, props: { attack, fullAttack, health, fullHealth, strike } }) => html`
    <p class="sr-only">Ataque ${attack} de ${fullAttack}. Vida ${health} de ${fullHealth}.</p>
    <div class="side attack" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M20 2l2 2-10.5 12.5-4-4zM5 12l7 7-2 2-2.5-2.5L4 22l-2-2 3.5-3.5L3 14z" /></svg>
      <span>${attack < fullAttack ? `era ${fullAttack}` : 'Ataque'}</span>
      <b>${attack}</b>
      <div class="meter"><i class="now"></i></div>
    </div>
    <div class="side health" aria-hidden="true">
      <b>${health}</b>
      <span>${forecast(health, strike) || 'Vida'}</span>
      <svg viewBox="0 0 24 24"><path d="M12 21.5C5 15.5 2 11.8 2 8a5.3 5.3 0 0 1 10-2.4A5.3 5.3 0 0 1 22 8c0 3.8-3 7.5-10 13.5z" /></svg>
      <div class="meter"><i class="now"></i><i class="after"></i></div>
    </div>
  `,
})
