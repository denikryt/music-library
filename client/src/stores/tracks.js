import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from '../api/tracks'
import { createCollectionStore } from './createCollectionStore.js'

/**
 * Track catalog state for both gallery and table views.
 *
 * The store owns paging, sorting, and tag filters so every track-oriented view
 * reflects the same currently active filter state.
 */
export const useTracksStore = defineStore('tracks', () => {
  const base = createCollectionStore({
    fetchPage: (params) => api.getTracks(params),
    responseKey: 'tracks',
    defaultErrorMessage: 'Failed to load tracks',
  })
  const includeUntagged = ref(false)

  /**
   * Load tracks through the real API using the current pagination/filter state.
   */
  async function fetchTracks(type = 'track') {
    return base.fetchCollection({
      tags: base.selectedTags.value.join(','),
      untagged: includeUntagged.value || undefined,
      type,
    })
  }

  /**
   * Add a track by URL and refresh the current track listing.
   */
  async function addTrack(url) {
    base.error.value = null
    try {
      await api.createTrack(url)
      await fetchTracks()
    } catch (e) {
      base.error.value = e?.response?.data?.error ?? 'Failed to add track'
      throw e
    }
  }

  /**
   * Remove one track from both the backend and the current in-memory page.
   */
  async function deleteTrack(id) {
    try {
      await api.deleteTrack(id)
      base.items.value = base.items.value.filter(t => t._id !== id)
    } catch (e) {
      base.error.value = e?.response?.data?.error ?? 'Failed to delete track'
      throw e
    }
  }

  return {
    items: base.items,
    total: base.total,
    page: base.page,
    sort: base.sort,
    selectedTags: base.selectedTags,
    includeUntagged,
    loading: base.loading,
    error: base.error,
    totalPages: base.totalPages,
    fetchTracks,
    addTrack,
    deleteTrack,
    toggleSelectedTag: base.toggleSelectedTag,
    resetPage: base.resetPage,
  }
})
