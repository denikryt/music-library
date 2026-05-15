<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTagsStore } from '../stores/tags'
import TrackForm from '../components/tracks/TrackForm.vue'
import Toast from '../components/ui/Toast.vue'
import ConfirmDialog from '../components/ui/ConfirmDialog.vue'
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

const toast = ref({ visible: false, message: '', type: 'success' })
const confirmVisible = ref(false)

const isAlbum = computed(() => item.value?.type?.toLowerCase().includes('album'))

function showToast(message, type = 'success') {
  toast.value = { visible: true, message, type }
}

onMounted(async () => {
  try {
    const [{ data }] = await Promise.all([
      tracksApi.getItemById(route.params.id),
      tagsStore.fetchTags(),
    ])
    item.value = data

    if (data.album_url && !data.album_url.toLowerCase().includes('unknown')) {
      try {
        const { data: album } = await albumsApi.getAlbumByUrl(data.album_url)
        albumTags.value = album?.tags ?? []
      } catch {
        // album tags optional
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
    showToast('Changes were done')
  } catch (e) {
    error.value = e?.response?.data?.error ?? 'Failed to save'
    showToast('Failed to save changes', 'error')
  } finally {
    saving.value = false
  }
}

async function confirmDelete() {
  confirmVisible.value = false
  try {
    await tracksApi.deleteTrack(route.params.id)
    router.back()
  } catch (e) {
    showToast(e?.response?.data?.error ?? 'Failed to delete', 'error')
  }
}
</script>

<template>
  <div class="mx-auto max-w-7xl p-6">
    <div v-if="loading" class="text-gray-400">Loading...</div>
    <p v-else-if="error && !item" class="text-red-400 text-sm">{{ error }}</p>
    <template v-else-if="item">
      <TrackForm
        :track="item"
        :item-id="route.params.id"
        :all-tags="tagsStore.tags"
        :album-tags="isAlbum ? [] : albumTags"
        :saving="saving"
        @save="save"
        @cancel="router.back()"
        @delete="confirmVisible = true"
      />
    </template>
  </div>

  <ConfirmDialog
    message="Delete this item? This cannot be undone."
    :visible="confirmVisible"
    @confirm="confirmDelete"
    @cancel="confirmVisible = false"
  />

  <Toast
    :message="toast.message"
    :type="toast.type"
    :visible="toast.visible"
    @hide="toast.visible = false"
  />
</template>
