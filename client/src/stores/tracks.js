import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '../api/tracks'
import { toggleGalleryTagFilter } from '../utils/galleryTagFilter.js'

/**
 * Track catalog state for both gallery and table views.
 *
 * The store owns paging, sorting, and tag filters so every track-oriented view
 * reflects the same currently active filter state.
 */
export const useTracksStore = defineStore('tracks', () => {
  const items = ref([])
  const total = ref(0)
  const page = ref(1)
  const sort = ref('desc')
  const selectedTags = ref([])
  const includeUntagged = ref(false)
  const loading = ref(false)
  const error = ref(null)

  const totalPages = computed(() => Math.ceil(total.value / 50))

  /**
   * Load tracks through the real API using the current pagination/filter state.
   */
  async function fetchTracks(type = 'track') {
    loading.value = true
    error.value = null
    try {
      const { data } = await api.getTracks({
        page: page.value,
        sort: sort.value,
        tags: selectedTags.value.join(','),
        untagged: includeUntagged.value || undefined,
        type,
      })
      items.value = data.tracks
      total.value = data.total
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to load tracks'
    } finally {
      loading.value = false
    }
  }

  /**
   * Add a track by URL and refresh the current track listing.
   */
  async function addTrack(url) {
    error.value = null
    try {
      await api.createTrack(url)
      await fetchTracks()
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to add track'
      throw e
    }
  }

  /**
   * Remove one track from both the backend and the current in-memory page.
   */
  async function deleteTrack(id) {
    try {
      await api.deleteTrack(id)
      items.value = items.value.filter(t => t._id !== id)
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to delete track'
      throw e
    }
  }

  /**
   * Toggle one active tag filter in the same way the gallery chips behave.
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
    includeUntagged,
    loading,
    error,
    totalPages,
    fetchTracks,
    addTrack,
    deleteTrack,
    toggleSelectedTag,
  }
})
