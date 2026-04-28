<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTagsStore } from '../stores/tags'
import TrackForm from '../components/tracks/TrackForm.vue'
import * as tracksApi from '../api/tracks'
import * as albumsApi from '../api/albums'

const route = useRoute()
const router = useRouter()
const tagsStore = useTagsStore()

const item = ref(null)
const loading = ref(true)
const saving = ref(false)
const error = ref(null)
const albumTags = ref([])

const isAlbum = computed(() => item.value?.type?.toLowerCase().includes('album'))

onMounted(async () => {
  try {
    const [{ data }] = await Promise.all([
      tracksApi.getItemById(route.params.id),
      tagsStore.fetchTags(),
    ])
    item.value = data

    if (data.album_url) {
      try {
        const { data: album } = await albumsApi.getAlbumByUrl(data.album_url)
        albumTags.value = album?.tags ?? []
      } catch {
        // album tags are optional
      }
    }
  } catch {
    error.value = 'Failed to load item'
  } finally {
    loading.value = false
  }
})

async function save(form) {
  saving.value = true
  error.value = null
  try {
    await tracksApi.updateItem(route.params.id, form)
    router.back()
  } catch (e) {
    error.value = e?.response?.data?.error ?? 'Failed to save'
    saving.value = false
  }
}
</script>

<template>
  <div class="max-w-xl mx-auto p-6">
    <div v-if="loading" class="text-gray-400">Loading...</div>
    <p v-else-if="error && !item" class="text-red-400 text-sm">{{ error }}</p>
    <template v-else-if="item">
      <p v-if="error" class="mb-4 text-sm text-red-400">{{ error }}</p>
      <TrackForm
        :track="item"
        :all-tags="tagsStore.tags"
        :album-tags="isAlbum ? [] : albumTags"
        @save="save"
        @cancel="router.back()"
      />
    </template>
  </div>
</template>
