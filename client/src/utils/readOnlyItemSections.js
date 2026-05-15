/**
 * Normalize one item field into a display-safe string.
 *
 * Empty values disappear from the read-only detail screen so the guest layout
 * shows only meaningful metadata instead of blank placeholders.
 */
function normalizeReadOnlyValue(value) {
  if (value === undefined || value === null) {
    return ""
  }

  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : ""
  }

  return String(value).trim()
}

/**
 * Detect whether one library item represents an album.
 */
function isAlbumItem(item) {
  return String(item?.type || "").toLowerCase().includes("album")
}

/**
 * Build semantic display sections for the guest read-only item detail layout.
 *
 * The helper keeps layout decisions out of the Vue template so the component
 * can stay declarative while tests validate which metadata belongs to tracks
 * versus albums.
 */
export function buildReadOnlyItemSections(item) {
  const normalizedItem = item && typeof item === "object" ? item : {}
  const albumItem = isAlbumItem(normalizedItem)

  const sections = [
    ...(!albumItem && normalizeReadOnlyValue(normalizedItem.album_name)
      ? [{
          title: "Album",
          rows: [
            { label: "Album", value: normalizeReadOnlyValue(normalizedItem.album_name) },
          ],
        }]
      : []),
    {
      title: "Links",
      rows: [
        { label: "URL", value: normalizeReadOnlyValue(normalizedItem.url), href: normalizeReadOnlyValue(normalizedItem.url) },
        { label: "Album URL", value: normalizeReadOnlyValue(normalizedItem.album_url), href: normalizeReadOnlyValue(normalizedItem.album_url) },
        { label: "Lyrics Source", value: normalizeReadOnlyValue(normalizedItem.lyrics_source), href: normalizeReadOnlyValue(normalizedItem.lyrics_source) },
      ].filter(row => row.value),
    },
    {
      title: "Notes",
      rows: [
        { label: "Notes", value: normalizeReadOnlyValue(normalizedItem.notes), multiline: true },
      ].filter(row => row.value),
    },
  ]

  if (!albumItem) {
    sections.splice(2, 0, {
      title: "Lyrics",
      rows: [
        { label: "Lyrics", value: normalizeReadOnlyValue(normalizedItem.lyrics), multiline: true },
      ].filter(row => row.value),
    })
  }

  return sections.filter(section => section.rows.length > 0)
}
