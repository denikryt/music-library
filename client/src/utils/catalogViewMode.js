/**
 * Persist and resolve the active catalog presentation mode.
 *
 * The catalog has two presentation modes, gallery and table. Route paths only
 * encode the mode on list/gallery pages, so the current mode must be persisted
 * when the user toggles or lands on a catalog page. Detail screens then reuse
 * the stored mode when the user switches sections back from the bottom nav.
 */
const STORAGE_KEY = 'music-library.catalog-view-mode'
const VALID_MODES = new Set(['gallery', 'table'])

/**
 * Normalize any input into a supported catalog view mode.
 */
export function normalizeCatalogViewMode(mode) {
  return VALID_MODES.has(mode) ? mode : 'gallery'
}

/**
 * Read the last used catalog view mode from browser storage.
 *
 * This helper is intentionally defensive so server-side rendering or private
 * browsing modes do not break catalog navigation.
 */
export function getStoredCatalogViewMode() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return 'gallery'
  }

  try {
    return normalizeCatalogViewMode(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return 'gallery'
  }
}

/**
 * Persist the current catalog view mode for later section switches.
 */
export function setStoredCatalogViewMode(mode) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return normalizeCatalogViewMode(mode)
  }

  const normalizedMode = normalizeCatalogViewMode(mode)
  try {
    window.localStorage.setItem(STORAGE_KEY, normalizedMode)
  } catch {
    // Storage may be unavailable; the mode still remains valid for the caller.
  }

  return normalizedMode
}

/**
 * Resolve the next catalog section path from the current route and persisted mode.
 *
 * If the user is already on a catalog list/gallery route, the current path wins.
 * If they are on a detail page, the stored mode decides whether the next tab
 * should land on gallery or table.
 */
export function buildCatalogSectionPath(currentPath, collection) {
  const normalizedCollection = collection === 'review' ? 'review' : `${collection}s`
  const path = String(currentPath || '')
  const currentMode = path.startsWith('/list/') ? 'table' : path.startsWith('/') ? 'gallery' : getStoredCatalogViewMode()
  const mode = path.startsWith('/list/') || path === '/' || path.startsWith('/view/') || path.startsWith('/edit/') || path.startsWith('/review/') || path.startsWith('/post/')
    ? getStoredCatalogViewMode()
    : currentMode

  if (collection === 'artist') {
    return '/artists'
  }

  return mode === 'table' ? `/list/${normalizedCollection}` : `/${normalizedCollection}`
}
