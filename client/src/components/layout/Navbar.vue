<script setup>
import { ref } from 'vue'
import { useTracksStore } from '../../stores/tracks'

const url = ref('')
const loading = ref(false)
const error = ref(null)
const store = useTracksStore()

async function addTrack() {
  if (!url.value) return
  loading.value = true
  error.value = null
  try {
    await store.addTrack(url.value)
    url.value = ''
  } catch (e) {
    error.value = store.error ?? 'Failed to add track'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <nav class="flex flex-col px-6 py-3 bg-[hsl(0,0%,10%)]">
    <div class="flex items-center gap-4">
      <RouterLink to="/" class="font-bold text-lg shrink-0">Music Library</RouterLink>
      <input
        v-model="url"
        @keydown.enter="addTrack"
        :disabled="loading"
        placeholder="Add track URL..."
        :class="[
          'flex-1 bg-[hsl(0,0%,15%)] rounded px-3 py-1.5 text-sm outline-none focus:ring-1',
          error ? 'ring-1 ring-red-500' : 'focus:ring-white/20'
        ]"
      />
    </div>
    <p v-if="error" class="mt-1 text-xs text-red-400 pl-0">{{ error }}</p>
  </nav>
</template>
