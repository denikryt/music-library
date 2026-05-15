<script setup>
import { ref, onMounted } from 'vue'
import { apiClient } from '../api/http.js'

const artists = ref([])
const loading = ref(true)
const error = ref(null)

onMounted(async () => {
  try {
    const { data } = await apiClient.get('/artists')
    artists.value = data
  } catch {
    error.value = 'Failed to load artists'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="p-6">
    <h1 class="text-xl font-bold mb-4">Artists</h1>
    <p v-if="error" class="text-sm text-red-400">{{ error }}</p>
    <div v-else-if="loading" class="text-gray-400">Loading...</div>
    <p v-else-if="artists.length === 0" class="text-gray-500 text-sm">No artists found</p>
    <ul v-else class="space-y-1">
      <li v-for="artist in artists" :key="artist" class="text-sm text-gray-300">{{ artist }}</li>
    </ul>
  </div>
</template>
