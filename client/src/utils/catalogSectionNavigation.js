/**
 * Build the next catalog section path while preserving the current view mode.
 *
 * Tracks, albums, and review can render in gallery or list mode. When the user
 * switches sections from the bottom navigation, the destination should keep the
 * current mode instead of silently snapping back to gallery. Detail pages and
 * other non-catalog paths fall back to the last persisted catalog mode.
 */
import { getStoredCatalogViewMode } from './catalogViewMode.js'

export function buildCatalogSectionPath(currentPath, collection) {
  const normalizedCollection = collection === 'review' ? 'review' : `${collection}s`
  const path = String(currentPath || '')
  const mode = path.startsWith('/list/')
    ? 'table'
    : (path.startsWith('/tracks') || path.startsWith('/albums') || path.startsWith('/review'))
      ? 'gallery'
      : getStoredCatalogViewMode()

  if (collection === 'artist') {
    return '/artists'
  }

  return mode === 'table' ? `/list/${normalizedCollection}` : `/${normalizedCollection}`
}
