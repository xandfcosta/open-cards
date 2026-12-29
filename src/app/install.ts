/** O convite do navegador para instalar. Só existe no Chrome, no Edge e parentes. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

/** `ask`: o navegador instala. `explain`: a pessoa instala pelo menu dele. */
export type InstallWay = 'ask' | 'explain' | 'none'

const listeners = new Set<(way: InstallWay) => void>()
let invitation: InstallPrompt | null = null

/** `standalone` só existe no Safari, e o do Mac não tem toque. */
const onIphone = () =>
  'standalone' in navigator && !navigator.standalone && navigator.maxTouchPoints > 0

const installWay = (): InstallWay => {
  if (invitation) return 'ask'
  return onIphone() ? 'explain' : 'none'
}

const invite = (next: InstallPrompt | null) => {
  invitation = next
  for (const listener of listeners) listener(installWay())
}

/** O navegador convida uma vez, logo que a página abre, e não espera o hub estar na tela. */
export const awaitInvitation = (): void => {
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    invite(event as InstallPrompt)
  })
  addEventListener('appinstalled', () => invite(null))
}

export const onInstallable = (listener: (way: InstallWay) => void): (() => void) => {
  listeners.add(listener)
  listener(installWay())
  return () => listeners.delete(listener)
}

export const install = async (): Promise<void> => {
  const accepted = invitation
  // Cada convite vale uma vez. Se a pessoa recusar, o navegador decide quando convidar de novo.
  invite(null)
  await accepted?.prompt()
}
