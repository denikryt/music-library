<script setup>
/**
 * Render the persistent bottom navigation for catalog section switching.
 *
 * Catalog tabs must preserve the current gallery/list mode when the user moves
 * between tracks, albums, and review. The artists tab remains a dedicated
 * standalone route.
 */
import { useRoute } from 'vue-router'
import { buildCatalogSectionPath } from '../../utils/catalogSectionNavigation.js'

const route = useRoute()

const tabs = [
  { label: 'Tracks', collection: 'track', match: ['/tracks', '/list/tracks'] },
  { label: 'Albums', collection: 'album', match: ['/albums', '/list/albums'] },
  { label: 'Review', collection: 'review', match: ['/review', '/list/review'] },
  { label: 'Artists', collection: 'artist', match: ['/artists'] },
]

/**
 * Resolve one tab destination from the current route.
 *
 * The bottom bar keeps the active list/gallery mode across catalog sections so
 * the user does not lose their chosen presentation when switching tabs.
 */
function tabPath(tab) {
  return buildCatalogSectionPath(route.path, tab.collection)
}

/**
 * Detect the active tab from the current route path.
 */
function isActive(tab) {
  return tab.match.some(p => route.path === p)
}
</script>

<template>
  <nav class="fixed bottom-0 left-0 right-0 bg-[hsl(0,0%,10%)] border-t border-white/10 flex z-40">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.label"
      :to="tabPath(tab)"
      class="flex-1 flex flex-col items-center justify-center py-3 gap-1 text-xs transition"
      :class="isActive(tab) ? 'text-white' : 'text-gray-500 hover:text-gray-300'"
    >
      <span class="text-lg leading-none">
        <template v-if="tab.label === 'Tracks'">🎵</template>
        <template v-else-if="tab.label === 'Albums'">💿</template>
        <template v-else-if="tab.label === 'Review'">📝</template>
        <template v-else-if="tab.label === 'Artists'">🎤</template>
      </span>
      <span>{{ tab.label }}</span>
      <span v-if="isActive(tab)" class="w-1 h-1 rounded-full bg-white" />
    </RouterLink>
  </nav>
</template>
