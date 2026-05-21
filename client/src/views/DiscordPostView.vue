<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import DiscordPostForm from '../components/discord/DiscordPostForm.vue'
import { getCollectionDefinition, normalizeCollectionType } from '../catalog/collectionRegistry.js'

const props = defineProps({
  collection: { type: String, default: 'track' },
})
const route = useRoute()
const track = ref(null)
const loading = ref(true)
const error = ref(null)

onMounted(async () => {
  try {
    const definition = getCollectionDefinition(normalizeCollectionType(props.collection))
    const { data } = await definition.fetchItemById(route.params.id)
    track.value = data
  } catch {
    error.value = 'Failed to load item'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-if="loading" class="flex items-center justify-center py-20 text-gray-400">Loading...</div>
  <p v-else-if="error" class="p-6 text-red-400 text-sm">{{ error }}</p>
  <DiscordPostForm v-else-if="track" :track="track" :collection="props.collection" />
</template>
