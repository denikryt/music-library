import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '../api/review'
import { toggleGalleryTagFilter } from '../utils/galleryTagFilter.js'

/**
 * Review queue state shared by review gallery, table, and edit flows.
 *
 * The store mirrors the pagination and tag-filter behavior used by tracks and
 * albums so review can plug into the same views without bespoke state wiring.
 */
export const useReviewStore = defineStore('review', () => {
  const items = ref([])
  const total = ref(0)
  const page = ref(1)
  const sort = ref('desc')
  const selectedTags = ref([])
  const loading = ref(false)
  const error = ref(null)

  const totalPages = computed(() => Math.ceil(total.value / 50))

  /**
   * Load the current review queue page with the active tag filters applied.
   */
  async function fetchReview() {
    loading.value = true
    error.value = null
    try {
      const { data } = await api.getReview({
        page: page.value,
        sort: sort.value,
        tags: selectedTags.value,
      })
      items.value = data.review
      total.value = data.total
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to load review queue'
    } finally {
      loading.value = false
    }
  }

  /**
   * Persist one review edit and keep the store in sync with the saved payload.
   */
  async function updateReview(id, payload) {
    error.value = null
    try {
      const { data } = await api.updateReviewItem(id, payload)
      items.value = items.value.map(item => item._id === id ? data : item)
      return data
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to update review item'
      throw e
    }
  }

  /**
   * Approve one queue item as a track and remove it from the local queue.
   */
  async function approveAsTrack(id) {
    error.value = null
    try {
      const { data } = await api.approveReviewAsTrack(id)
      items.value = items.value.filter(item => item._id !== id)
      total.value = Math.max(0, total.value - 1)
      return data
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to approve review item'
      throw e
    }
  }

  /**
   * Approve one queue item as an album and remove it from the local queue.
   */
  async function approveAsAlbum(id) {
    error.value = null
    try {
      const { data } = await api.approveReviewAsAlbum(id)
      items.value = items.value.filter(item => item._id !== id)
      total.value = Math.max(0, total.value - 1)
      return data
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to approve review item'
      throw e
    }
  }

  /**
   * Toggle one active review tag filter using the same multi-select semantics
   * as the gallery chips used elsewhere in the catalog.
   */
  function toggleSelectedTag(tag) {
    selectedTags.value = toggleGalleryTagFilter(selectedTags.value, tag)
  }

  return {
    items,
    total,
    page,
    sort,
    selectedTags,
    loading,
    error,
    totalPages,
    fetchReview,
    updateReview,
    approveAsTrack,
    approveAsAlbum,
    toggleSelectedTag,
  }
})
