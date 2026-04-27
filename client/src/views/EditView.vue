<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTagsStore } from '../stores/tags'
import TrackForm from '../components/tracks/TrackForm.vue'
import * as tracksApi from '../api/tracks'

const route = useRoute()
const router = useRouter()
const tagsStore = useTagsStore()

const track = ref(null)
const loading = ref(true)

onMounted(async () => {
  await tagsStore.fetchTags()
  const { data } = await tracksApi.getTrackById(route.params.id)
  track.value = data
  loading.value = false
})

async function save(form) {
  await tracksApi.updateTrack(route.params.id, form)
  router.back()
}
</script>

<template>
  <div class="max-w-xl mx-auto p-6">
    <div v-if="loading" class="text-gray-400">Loading...</div>
    <TrackForm
      v-else-if="track"
      :track="track"
      :all-tags="tagsStore.tags"
      @save="save"
      @cancel="router.back()"
    />
  </div>
</template>
