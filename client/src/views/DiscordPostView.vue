<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useTagsStore } from '../stores/tags'
import DiscordPostForm from '../components/discord/DiscordPostForm.vue'
import * as tracksApi from '../api/tracks'

const route = useRoute()
const tagsStore = useTagsStore()

const track = ref(null)
const loading = ref(true)

onMounted(async () => {
  await tagsStore.fetchTags()
  const { data } = await tracksApi.getTrackById(route.params.id)
  track.value = data
  loading.value = false
})
</script>

<template>
  <div v-if="loading" class="flex items-center justify-center py-20 text-gray-400">Loading...</div>
  <DiscordPostForm v-else-if="track" :track="track" :available-tags="tagsStore.tags" />
</template>
