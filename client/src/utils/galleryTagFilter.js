import { tagColor } from './tagColor.js'

/**
 * Normalize a tag value before using it in gallery filter state.
 *
 * The gallery allows users to click visual tags directly, so filter state must
 * compare labels consistently even when whitespace slips into the source data.
 */
function normalizeGalleryTag(tag) {
  return String(tag || '').trim()
}

/**
 * Toggle one gallery tag inside a multi-select filter array.
 *
 * A repeated click on the same tag turns that filter off, while clicking
 * different tags accumulates them for multi-tag filtering.
 */
export function toggleGalleryTagFilter(selectedTags, tag) {
  const normalizedTag = normalizeGalleryTag(tag)
  if (!normalizedTag) {
    return Array.isArray(selectedTags) ? selectedTags.slice() : []
  }

  const currentTags = Array.isArray(selectedTags) ? selectedTags.map(normalizeGalleryTag).filter(Boolean) : []
  if (currentTags.includes(normalizedTag)) {
    return currentTags.filter(currentTag => currentTag !== normalizedTag)
  }

  return [...currentTags, normalizedTag]
}

/**
 * Check whether a tag is currently active in the gallery filter state.
 */
export function isGalleryTagSelected(selectedTags, tag) {
  const normalizedTag = normalizeGalleryTag(tag)
  if (!normalizedTag) {
    return false
  }

  return Array.isArray(selectedTags) && selectedTags.map(normalizeGalleryTag).includes(normalizedTag)
}

/**
 * Derive the visual tag style for gallery cards.
 *
 * Active tags keep the same hue as the idle state, but shift to a brighter
 * lightness so the user can spot which filters are currently applied.
 */
export function galleryTagStyle(tag, selected = false) {
  return tagColor(tag, { selected })
}
