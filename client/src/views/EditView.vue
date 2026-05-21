<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTagsStore } from '../stores/tags'
import { useReviewStore } from '../stores/review'
import { useAuthStore } from '../stores/auth'
import ReadOnlyItemDetails from '../components/items/ReadOnlyItemDetails.vue'
import TrackForm from '../components/tracks/TrackForm.vue'
import Toast from '../components/ui/Toast.vue'
import ConfirmDialog from '../components/ui/ConfirmDialog.vue'
import * as tracksApi from '../api/tracks'
import * as albumsApi from '../api/albums'
import * as reviewApi from '../api/review'

const props = defineProps({
  readOnly: { type: Boolean, default: false },
  collection: { type: String, default: '' },
})

const route = useRoute()
const router = useRouter()
const tagsStore = useTagsStore()
const reviewStore = useReviewStore()
const authStore = useAuthStore()

const item = ref(null)
const loading = ref(true)
const saving = ref(false)
const error = ref(null)
const albumTags = ref([])

const toast = ref({ visible: false, message: '', type: 'success' })
const confirmVisible = ref(false)

const isAlbum = computed(() => item.value?.type?.toLowerCase().includes('album'))
const isReviewCollection = computed(() => props.collection === 'review')
const effectiveReadOnly = computed(() => props.readOnly || (isReviewCollection.value && !authStore.authenticated))
const viewTitle = computed(() => effectiveReadOnly.value ? 'Item details' : 'Edit item')
const viewSubtitle = computed(() => {
  if (effectiveReadOnly.value && isReviewCollection.value) {
    return 'Read-only view of the selected review queue item.'
  }
  if (effectiveReadOnly.value) {
    return 'Read-only guest view of the selected library item.'
  }
  return isReviewCollection.value
    ? 'Review queue editing mode with approval controls.'
    : 'Admin editing mode with full mutation controls.'
})

/**
 * Surface save state to admins without affecting the guest-only detail mode.
 */
function showToast(message, type = 'success') {
  toast.value = { visible: true, message, type }
}

onMounted(async () => {
  try {
    const primaryRequest = isReviewCollection.value
      ? reviewApi.getReviewItemById(route.params.id)
      : tracksApi.getItemById(route.params.id)

    const tasks = [primaryRequest]
    if (!effectiveReadOnly.value) {
      tasks.push(tagsStore.fetchTags())
    }

    const [{ data }] = await Promise.all(tasks)
    item.value = data

    if (!effectiveReadOnly.value && data.album_url && !data.album_url.toLowerCase().includes('unknown')) {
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

/**
 * Persist admin edits for the current item.
 */
async function save(form) {
  saving.value = true
  error.value = null
  try {
    if (isReviewCollection.value) {
      await reviewStore.updateReview(route.params.id, form)
    } else {
      await tracksApi.updateItem(route.params.id, form)
    }
    showToast('Changes were done')
  } catch (e) {
    error.value = e?.response?.data?.error ?? 'Failed to save'
    showToast('Failed to save changes', 'error')
  } finally {
    saving.value = false
  }
}

/**
 * Delete the current item from the admin view after confirmation.
 */
async function confirmDelete() {
  confirmVisible.value = false
  try {
    await tracksApi.deleteTrack(route.params.id)
    router.back()
  } catch (e) {
    showToast(e?.response?.data?.error ?? 'Failed to delete', 'error')
  }
}

/**
 * Approve the current review item into the working tracks collection.
 */
async function approveAsTrack() {
  saving.value = true
  error.value = null
  try {
    await reviewStore.approveAsTrack(route.params.id)
    await router.push('/review')
  } catch (e) {
    error.value = e?.response?.data?.error ?? 'Failed to approve as track'
    showToast('Failed to approve review item', 'error')
  } finally {
    saving.value = false
  }
}

/**
 * Approve the current review item into the working albums collection.
 */
async function approveAsAlbum() {
  saving.value = true
  error.value = null
  try {
    await reviewStore.approveAsAlbum(route.params.id)
    await router.push('/review')
  } catch (e) {
    error.value = e?.response?.data?.error ?? 'Failed to approve as album'
    showToast('Failed to approve review item', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl p-6">
    <div v-if="loading" class="text-gray-400">Loading...</div>
    <p v-else-if="error && !item" class="text-red-400 text-sm">{{ error }}</p>
    <template v-else-if="item">
      <div class="mb-6">
        <p class="text-xs uppercase tracking-[0.25em] text-gray-500">{{ effectiveReadOnly ? 'Guest view' : 'Admin view' }}</p>
        <h1 class="mt-2 text-2xl font-semibold text-white">{{ viewTitle }}</h1>
        <p class="mt-2 text-sm text-gray-400">{{ viewSubtitle }}</p>
      </div>
      <ReadOnlyItemDetails
        v-if="effectiveReadOnly"
        :item="item"
      />
      <TrackForm
        v-else
        :track="item"
        :item-id="route.params.id"
        :collection="props.collection || item.type"
        :all-tags="tagsStore.tags"
        :album-tags="isAlbum ? [] : albumTags"
        :saving="saving"
        :read-only="effectiveReadOnly"
        @save="save"
        @cancel="router.back()"
        @delete="confirmVisible = true"
        @approve-track="approveAsTrack"
        @approve-album="approveAsAlbum"
      />
    </template>
  </div>

  <ConfirmDialog
    v-if="!effectiveReadOnly"
    message="Delete this item? This cannot be undone."
    :visible="confirmVisible"
    @confirm="confirmDelete"
    @cancel="confirmVisible = false"
  />

  <Toast
    v-if="!effectiveReadOnly"
    :message="toast.message"
    :type="toast.type"
    :visible="toast.visible"
    @hide="toast.visible = false"
  />
</template>
