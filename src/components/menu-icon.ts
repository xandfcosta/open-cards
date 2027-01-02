import type { TaggedLiteral } from '../vendor/datastar-rocket.js'

const DRAWINGS = {
  resume: 'M6 3v18l14-9z',
  rules: 'M11 6C9 4.5 6 4 2 4v14c4 0 7 .5 9 2zM13 6c2-1.5 5-2 9-2v14c-4 0-7 .5-9 2z',
  mute: 'M2 9h4l6-5v16l-6-5H2zM16 8.100l2.500 2.500L21 8.100 22.400 9.500 19.900 12l2.500 2.500-1.400 1.400-2.500-2.500-2.500 2.500-1.400-1.400L17.100 12l-2.500-2.500z',
  unmute:
    'M2 9h4l6-5v16l-6-5H2zM14.500 7.500a5.500 5.500 0 0 1 0 9zM17.500 4.500a9.500 9.500 0 0 1 0 15v-2.800a7 7 0 0 0 0-9.400z',
  screen: 'M3 3h7v3H6v4H3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3zM18 14h3v7h-7v-3h4z',
  broadcast:
    'M12 9.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM7.800 6.300 9.500 8a5.700 5.700 0 0 0 0 8l-1.700 1.700a8 8 0 0 1 0-11.400zM16.200 6.300a8 8 0 0 1 0 11.400L14.500 16a5.700 5.700 0 0 0 0-8zM4.600 3.100 6.300 4.800a10.200 10.200 0 0 0 0 14.400l-1.700 1.700a12.600 12.600 0 0 1 0-17.800zM19.400 3.100a12.600 12.600 0 0 1 0 17.800l-1.700-1.700a10.200 10.200 0 0 0 0-14.400z',
  giveUp: 'M4 2h2.500v20H4zM8.500 3c4-1.500 6.500 2 12 0v10c-5.500 2-8-1.500-12 0z',
  restart: 'M12 4a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5v3.500l6-5-6-5z',
  games: 'M9 2h11v15h-3V5H9zM4 7h11v15H4z',
  link: 'M10.500 6.500 13 4a5 5 0 0 1 7 7l-2.500 2.500-2-2L18 9a2.200 2.200 0 0 0-3-3l-2.500 2.500zM13.500 17.500 11 20a5 5 0 0 1-7-7l2.500-2.500 2 2L6 15a2.200 2.200 0 0 0 3 3l2.500-2.500zM14.500 7.500l2 2-7 7-2-2z',
  qr: 'M3 3h8v8H3zm2.500 2.500v3h3v-3zM13 3h8v8h-8zm2.500 2.500v3h3v-3zM3 13h8v8H3zm2.500 2.500v3h3v-3zM13 13h3.500v3.500H13zM17.500 17.500H21V21h-3.500z',
  share:
    'M17 2.5a3.500 3.500 0 1 1-2.600 5.800L9.300 11a3.500 3.500 0 0 1 0 2l5.100 2.700a3.500 3.500 0 1 1-.9 1.800l-5.100-2.700a3.500 3.500 0 1 1 0-5.600l5.100-2.700A3.500 3.500 0 0 1 17 2.500z',
  image:
    'M2 4h20v2.500H2zM2 17.500h20V20H2zM2 6h2.500v12H2zM19.500 6H22v12h-2.500zM5.500 16.500l4-6 3 3.500 2.500-2.500 3.500 5z',
  stop: 'M5 5h14v14H5z',
  install: 'M10 3h4v7h4.500L12 16.500 5.500 10H10zM4 18h16v3H4z',
  leave: 'M3 3h11v5h-3V6H6v12h5v-2h3v5H3zM15.500 7l6 5-6 5v-3.500H9v-3h6.500z',
} as const

export type MenuIcon = keyof typeof DRAWINGS

/**
 * O ícone de um botão de menu. Ele mostra o que o botão faz, e quem ouve a tela fica só com o texto.
 * `shown` é uma expressão, para o botão que muda de função. O traçado vai por `data-attr` porque o
 * navegador acusa erro no marcador que o Rocket põe no lugar dele enquanto monta o HTML.
 */
export const menuIcon = (html: TaggedLiteral, name: MenuIcon, shown = 'true') => html`
  <svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true" data-attr:hidden="${`!(${shown})`}">
    <path data-attr:d="${`'${DRAWINGS[name]}'`}" />
  </svg>
`
