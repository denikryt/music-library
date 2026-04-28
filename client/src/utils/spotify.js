export function buildSpotifyEmbedUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return null
  const match = url.trim().match(
    /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z]{2,}\/)?([^/?#]+)\/([A-Za-z0-9]+)(?:[/?#].*)?$/i
  )
  if (!match) return null
  const [, type, id] = match
  const supported = new Set(['album', 'artist', 'episode', 'playlist', 'show', 'track'])
  if (!supported.has(type.toLowerCase()) || !id) return null
  return `https://open.spotify.com/embed/${type.toLowerCase()}/${id}?utm_source=generator`
}
