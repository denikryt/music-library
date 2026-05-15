/**
 * Build a deterministic hue for one tag label.
 *
 * Active filter chips keep the same hue but shift to a brighter palette so the
 * gallery can distinguish selected tags without inventing a second color code.
 */
export function tagColor(tag, options = {}) {
  const { selected = false } = options
  let hash = 0
  for (const ch of String(tag)) hash = (hash * 31 + ch.charCodeAt(0)) & 0xffffffff
  const hue = Math.abs(hash) % 360
  return {
    background: selected
      ? `hsl(${hue}, 42%, 44%)`
      : `hsl(${hue}, 42%, 18%)`,
    color: selected
      ? `hsl(${hue}, 72%, 94%)`
      : `hsl(${hue}, 68%, 82%)`,
  }
}
