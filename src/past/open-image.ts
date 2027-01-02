import './open-image.css'
import { menuIcon } from '../components/menu-icon'
import { readImageCode } from '../image-code'
import { rocket } from '../vendor/datastar-rocket.js'
import { RECEIVED_LINK, receiveMatch } from './received'
import { unpackMatch } from './shared-match'

const NO_CODE =
  'Não achei uma partida nesta imagem. Se ela foi cortada ou editada, peça que mandem de novo.'
const UNKNOWN =
  'O código desta imagem não é de uma partida que este aplicativo saiba abrir. Se ela for do Open Cards, atualize o aplicativo.'
const UNREADABLE =
  'O arquivo não abriu como imagem. Escolha a foto ou a figura que você recebeu.'

const bytesIn = async (file: File): Promise<Uint8Array | null> => {
  const image = await createImageBitmap(file)
  try {
    return await readImageCode(image)
  } finally {
    image.close()
  }
}

/** Explica como carregar a imagem de uma partida que outra pessoa mandou, e a abre. */
rocket('open-image', {
  mode: 'light',
  setup: ({ $$, action, host }) => {
    const sheet = () => host.querySelector<HTMLDialogElement>('dialog')
    $$.reading = false
    $$.failed = ''
    action('open', () => {
      $$.failed = ''
      sheet()?.showModal()
    })
    action('close', () => sheet()?.close())
    action('read', async (_context, input: HTMLInputElement) => {
      const [file] = input.files ?? []
      // Escolher o mesmo arquivo de novo também conta.
      input.value = ''
      if (!file || $$.reading) return
      $$.reading = true
      $$.failed = ''
      try {
        const bytes = await bytesIn(file)
        const match = bytes && unpackMatch(bytes)
        if (match) {
          receiveMatch(match)
          sheet()?.close()
          location.hash = RECEIVED_LINK
        } else $$.failed = bytes ? UNKNOWN : NO_CODE
      } catch (error) {
        console.error('Falha ao ler a imagem', error)
        $$.failed = UNREADABLE
      }
      $$.reading = false
    })
  },
  render: ({ html }) => html`
    <button type="button" class="load" aria-label="Carregar partida" data-on:click="@open()">
      ${menuIcon(html, 'image')}<span>Carregar partida</span>
    </button>
    <dialog aria-labelledby="load-title">
      <h2 id="load-title">Carregar partida</h2>
      <p>Alguém mandou a imagem de uma partida? Ela guarda o jogo inteiro, e você revê cada jogada.</p>
      <ol>
        <li>Salve no aparelho a imagem que você recebeu.</li>
        <li>Toque em “Escolher imagem” e selecione-a.</li>
      </ol>
      <p>Use a imagem inteira, sem cortar nem editar: a partida está no código quadrado dela.</p>
      <p role="alert" data-attr:hidden="!$$failed" data-text="$$failed"></p>
      <label>
        <input type="file" accept="image/*" data-on:change="@read(el)" />
        <span data-text="$$reading ? 'Lendo a imagem…' : 'Escolher imagem'"></span>
      </label>
      <button type="button" class="secondary" data-on:click="@close()">Voltar</button>
    </dialog>
  `,
})
