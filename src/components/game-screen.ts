import '@fontsource/big-shoulders-display/900.css'
import '@fontsource-variable/schibsted-grotesk'
import './game-screen.css'
import { changeScreen } from '../effects/screen-change'
import { isMuted, toggleMuted } from '../effects/sound'
import type { PastMatch } from '../match-archive'
import { type MatchSummary, NO_SUMMARY } from '../match-summary'
import { onUnsaved } from '../unsaved'
import type {
  InferProps,
  PropDefs,
  SetupContext,
  TaggedLiteral,
} from '../vendor/datastar-rocket.js'
import type { Artwork } from './artwork'
import { menuIcon } from './menu-icon'
import './match-summary'

type ScreenContext = Pick<
  SetupContext<InferProps<PropDefs>>,
  '$$' | 'action' | 'cleanup' | 'host'
>

export interface GameScreen {
  closeMenu(): void
  /** O que a tela de fim conta. Ela só aparece depois, quando a mesa avisa que acabou. */
  summarize(summary: MatchSummary, match?: Omit<PastMatch, 'playedAt'>): void
  /** Troca a partida por outra, com a animação de quem sai do fim ou do meio do jogo. */
  renew(begin: () => void): void
}

export const pauseIcon: Artwork = (html) => html`
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" /></svg>
`

export const listIcon: Artwork = (html) => html`
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v3H4zM4 10.5h16v3H4zM4 16h16v3H4z" /></svg>
`

/** O elemento que a mesa sempre desenha. Faltar é erro de quem mudou o desenho. */
export const findPart = <T extends HTMLElement>(
  host: HTMLElement,
  selector: string,
): T => {
  const el = host.querySelector<T>(selector)
  if (!el) throw new Error(`A mesa não tem ${selector}`)
  return el
}

/** O que toda tela de jogo tem em volta da mesa: o menu, o som, a tela cheia e o fim. */
export const setupGameScreen = ({
  $$,
  action,
  cleanup,
  host,
}: ScreenContext): GameScreen => {
  // Só os que são da tela: os botões do fim trazem uma janela com o mesmo estilo.
  const menu = () => host.querySelector<HTMLDialogElement>('main > dialog.menu')
  const rules = () => host.querySelector<HTMLDialogElement>('dialog.rules')
  const closeMenu = () => menu()?.close()

  $$.ended = false
  $$.summary = NO_SUMMARY
  $$.finished = ''
  $$.paused = false
  $$.giving_up = false
  $$.muted = isMuted()
  $$.can_fill_screen = document.fullscreenEnabled === true
  $$.unsaved = false
  cleanup(
    onUnsaved(() => {
      $$.unsaved = true
    }),
  )

  action('openMenu', () => {
    $$.paused = true
    menu()?.showModal()
  })
  action('closeMenu', closeMenu)
  action('openRules', () => rules()?.showModal())
  action('closeRules', () => rules()?.close())
  action('unpause', () => {
    $$.paused = false
    $$.giving_up = false
  })
  action('toggleSound', () => {
    $$.muted = toggleMuted()
  })
  action('fillScreen', () => {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    change.catch((error) => console.error('Falha ao mudar para tela cheia', error))
    closeMenu()
  })
  action('end', () => {
    if ($$.ended) return
    changeScreen('fall', () => {
      $$.ended = true
      host.querySelector<HTMLElement>('.ending button')?.focus({ preventScroll: true })
    })
  })
  return {
    closeMenu,
    summarize: (summary, match) => {
      $$.summary = summary
      // Em texto: o diário tem `null`, e num signal o Datastar tiraria a chave. E sem a hora: a mesa
      // se redesenha quando alguém sai, e um texto novo fecharia o cartaz de quem compartilha.
      $$.finished = match ? JSON.stringify({ ...match, playedAt: 0 }) : ''
    },
    renew: (begin) => {
      closeMenu()
      changeScreen($$.ended ? 'lift' : 'renew', () => {
        $$.ended = false
        begin()
      })
    },
  }
}

/** Os botões de som e de tela cheia do menu. */
export const deviceControls = (html: TaggedLiteral) => html`
  <button
    type="button"
    class="quiet"
    data-on:click="@toggleSound()"
  >
    ${menuIcon(html, 'unmute', '$$muted')}
    ${menuIcon(html, 'mute', '!$$muted')}
    <span data-text="$$muted ? 'Ligar o som' : 'Desligar o som'"></span>
  </button>
  <button
    type="button"
    class="quiet"
    data-attr:hidden="!$$can_fill_screen"
    data-on:click="@fillScreen()"
  >${menuIcon(html, 'screen')}<span>Tela cheia</span></button>
`

/**
 * Larga a partida e começa outra com `restart`. Não há como desfazer, então pede um segundo toque;
 * com a partida encerrada, não há o que largar.
 */
export const giveUpButton = (
  html: TaggedLiteral,
  restart: string,
  shown = 'true',
) => html`
  <button
    type="button"
    class="quiet give-up"
    data-attr:hidden="${`!(${shown})`}"
    data-class:sure="$$giving_up"
    data-on:click="${`$$view.status !== 'playing' || $$giving_up ? ${restart} : ($$giving_up = true)`}"
    data-on:blur="$$giving_up = false"
  >
    ${menuIcon(html, 'giveUp', "$$view.status === 'playing'")}
    ${menuIcon(html, 'restart', "$$view.status !== 'playing'")}
    <span data-text="$$view.status !== 'playing' ? 'Nova partida' : $$giving_up ? 'Desistir mesmo?' : 'Desistir e recomeçar'"></span>
  </button>
`

/**
 * A última saída do menu: larga a tela, e a partida continua guardada. `onClick` é uma expressão, para
 * quem precisa perguntar antes.
 */
export const otherGamesLink = (html: TaggedLiteral, onClick = 'true') => html`
  <a class="button-link quiet" href="#" data-on:click="${onClick}">${menuIcon(html, 'games')}<span>Outros jogos</span></a>
`

/** Quem não sabe que as cartas se explicam não descobriria sozinho. */
export const helpHint = (html: TaggedLiteral) => html`
  <p class="help-hint">Para saber o que uma carta faz, segure o dedo ou pare o mouse nela.</p>
`

/** O jogo continua mesmo sem poder ser guardado, mas quem joga precisa saber. */
export const unsavedNotice = (html: TaggedLiteral) => html`
  <div class="unsaved" role="alert" data-attr:hidden="!$$unsaved">
    <p>O navegador não deixou guardar a partida. Dá para continuar, mas ela pode se perder se você fechar a página.</p>
    <button type="button" class="primary" data-on:click="$$unsaved = false">Entendi</button>
  </div>
`

/** O fim da partida, por cima da mesa. Lê `$$view.status` e `$$view.ending` de quem o desenha. */
export const endingScreen = (html: TaggedLiteral, actions: unknown = '') => html`
  <section
    class="ending"
    aria-live="polite"
    data-attr:hidden="!$$ended"
    data-class:won="$$view.status === 'won'"
  >
    <div class="outcome">
      <h2 data-text="$$view.ending.title"></h2>
      <p data-text="$$view.ending.text"></p>
    </div>
    <match-summary data-attr:summary="$$summary"></match-summary>
    <div class="next">${actions}</div>
  </section>
`
