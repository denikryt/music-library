<script setup>
import { ref } from 'vue'
import { useTracksStore } from '../../stores/tracks'

const url = ref('')
const loading = ref(false)
const store = useTracksStore()

async function addTrack() {
  if (!url.value) return
  loading.value = true
  await store.addTrack(url.value)
  url.value = ''
  loading.value = false
}
</script>

<template>
  <nav class="flex items-center gap-4 px-6 py-3 bg-[hsl(0,0%,10%)]">
    <RouterLink to="/" class="font-bold text-lg">Music Library</RouterLink>
    <input
      v-model="url"
      @keydown.enter="addTrack"
      :disabled="loading"
      placeholder="Add track URL..."
      class="flex-1 bg-[hsl(0,0%,15%)] rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-white/20"
    />
  </nav>
</template>
