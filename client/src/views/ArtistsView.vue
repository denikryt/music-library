<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'

const artists = ref([])
const loading = ref(true)

onMounted(async () => {
  const { data } = await axios.get('/api/artists')
  artists.value = data
  loading.value = false
})
</script>

<template>
  <div class="p-6">
    <h1 class="text-xl font-bold mb-4">Artists</h1>
    <div v-if="loading" class="text-gray-400">Loading...</div>
    <ul v-else class="space-y-1">
      <li v-for="artist in artists" :key="artist" class="text-sm text-gray-300">{{ artist }}</li>
    </ul>
  </div>
</template>
