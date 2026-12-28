const PARAM = 'assistir'

/** A sala vai depois do `#`, então o navegador nunca a envia ao servidor do site. */
export const watchLink = (page: string, roomId: string): string => {
  const url = new URL(page)
  url.hash = new URLSearchParams({ [PARAM]: roomId }).toString()
  return url.href
}

export const roomToWatch = (hash: string): string | null =>
  new URLSearchParams(hash.replace(/^#/, '')).get(PARAM) || null
