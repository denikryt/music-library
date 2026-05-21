<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '../../stores/auth'

const route = useRoute()
const authStore = useAuthStore()

const tabs = computed(() => [
  { label: 'Tracks', to: '/tracks', match: ['/tracks', '/list/tracks'] },
  { label: 'Albums', to: '/albums', match: ['/albums', '/list/albums'] },
  ...(authStore.authenticated
    ? [{ label: 'Review', to: '/review', match: ['/review', '/list/review'] }]
    : []),
  { label: 'Artists', to: '/artists', match: ['/artists'] },
])

function isActive(tab) {
  return tab.match.some(p => route.path === p)
}
</script>

<template>
  <nav class="fixed bottom-0 left-0 right-0 bg-[hsl(0,0%,10%)] border-t border-white/10 flex z-40">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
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
