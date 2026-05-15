import { buildSpotifyEmbedUrl } from './spotify.js'

/**
 * Build the shared preview model used by both admin and guest detail screens.
 *
 * The helper keeps the top-of-page layout data consistent across views:
 * a title on the left, cover art on the right, and a Spotify embed row below.
 * That separation lets the Vue templates stay structural while tests verify
 * the data contract that feeds the shared hero block.
 */
export function buildItemPreviewModel(item) {
  const normalizedItem = item && typeof item === 'object' ? item : {}
  const title = String(normalizedItem.name || 'Untitled item').trim() || 'Untitled item'
  const artist = String(normalizedItem.artist || '').trim()
  const spotifyEmbedUrl = buildSpotifyEmbedUrl(normalizedItem.url)

  return {
    title,
    artist,
    hasArtist: Boolean(artist),
    hasCover: Boolean(normalizedItem.thumbnail),
    hasSpotifyEmbed: Boolean(spotifyEmbedUrl),
    spotifyEmbedUrl,
    /**
     * The player wrapper matches the native Spotify embed footprint so the
     * outer card does not leave a dead gap below the iframe.
     */
    playerHeight: '152px',
  }
}
