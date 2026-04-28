export function tagColor(tag) {
  let hash = 0
  for (const ch of String(tag)) hash = (hash * 31 + ch.charCodeAt(0)) & 0xffffffff
  const hue = Math.abs(hash) % 360
  return {
    background: `hsl(${hue}, 45%, 28%)`,
    color: `hsl(${hue}, 70%, 80%)`,
  }
}
