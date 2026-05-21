/**
 * Resolve the detail route for one gallery card.
 *
 * Guests should land on a read-only detail screen, while authenticated admins
 * should land on the edit form for the same item.
 */
export function buildGalleryItemPath(itemId, authenticated, options = {}) {
  const normalizedId = String(itemId || '').trim()
  const normalizedCollection = typeof options.collection === 'string'
    ? options.collection.trim().toLowerCase()
    : ''

  // Review items need a collection-specific edit path so the client can keep
  // review reads and writes inside the dedicated review API/runtime mode.
  if (normalizedCollection === 'review') {
    return `/review/${normalizedId}`
  }

  const basePath = authenticated ? '/edit' : '/view'
  return `${basePath}/${normalizedId}`
}

/**
 * Determine whether one mixed collection item should render through the album
 * visual path instead of the track-oriented components.
 */
export function isAlbumLikeItem(item) {
  const normalizedType = typeof item?.type === 'string'
    ? item.type.toLowerCase()
    : String(item?.type || '').toLowerCase()

  return normalizedType.includes('album')
}
