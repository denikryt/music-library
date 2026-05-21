import { getCollectionDefinition, normalizeCollectionType } from '../catalog/collectionRegistry.js'

/**
 * Resolve the detail route for one gallery card.
 *
 * Guests should land on a read-only detail screen, while authenticated admins
 * should land on the edit form for the same item.
 */
export function buildGalleryItemPath(itemId, authenticated, options = {}) {
  const normalizedId = String(itemId || '').trim()
  const collection = normalizeCollectionType(options.collection)
  const definition = getCollectionDefinition(collection)
  return authenticated
    ? definition.detailRoutes.admin(normalizedId)
    : definition.detailRoutes.guest(normalizedId)
}

/**
 * Resolve the explicit Discord publish route for one collection-bound item.
 */
export function buildDiscordPostPath(itemId, options = {}) {
  const normalizedId = String(itemId || '').trim()
  const collection = normalizeCollectionType(options.collection)
  const definition = getCollectionDefinition(collection)

  if (typeof definition.postRoute !== 'function') {
    return ''
  }

  return definition.postRoute(normalizedId)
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
