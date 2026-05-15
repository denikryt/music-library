/**
 * Resolve the detail route for one gallery card.
 *
 * Guests should land on a read-only detail screen, while authenticated admins
 * should land on the edit form for the same item.
 */
export function buildGalleryItemPath(itemId, authenticated) {
  const normalizedId = String(itemId || '').trim()
  const basePath = authenticated ? '/edit' : '/view'
  return `${basePath}/${normalizedId}`
}
