/** As seções do hub têm endereço, para a barra levar a elas de qualquer página do catálogo. */
export const GAMES_LINK = '#games'
export const MATCHES_LINK = '#matches'

const LINKS = [GAMES_LINK, MATCHES_LINK]

export const isSection = (hash: string): boolean => LINKS.includes(hash)

/** O endereço é o do hub, no topo ou numa seção. */
export const isHub = (hash: string): boolean =>
  hash === '' || hash === '#' || isSection(hash)

/** Põe na tela a seção do endereço, ou o topo da página quando ele não é de uma. */
export const showSection = (): void => {
  const section = isSection(location.hash) ? document.querySelector(location.hash) : null
  if (section) section.scrollIntoView({ behavior: 'instant' })
  else scrollTo({ top: 0, behavior: 'instant' })
}
