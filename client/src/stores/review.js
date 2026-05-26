import { defineStore } from 'pinia'
import * as api from '../api/review'
import { createCollectionStore } from './createCollectionStore.js'

/**
 * Review queue state shared by review gallery, table, and edit flows.
 *
 * The store reuses the same paging and filter foundation as tracks and albums,
 * while keeping review-specific update and approval actions explicit.
 */
export const useReviewStore = defineStore('review', () => {
  const base = createCollectionStore({
    fetchPage: (params) => api.getReview(params),
    responseKey: 'review',
    defaultErrorMessage: 'Failed to load review queue',
  })

  /**
   * Load the current review queue page with the active tag filters applied.
   */
  async function fetchReview() {
    return base.fetchCollection({
      tags: base.selectedTags.value.join(','),
    })
  }

  /**
   * Persist one review edit and keep the store in sync with the saved payload.
   */
  async function updateReview(id, payload) {
    base.error.value = null
    try {
      const { data } = await api.updateReviewItem(id, payload)
      base.items.value = base.items.value.map((item) => (item._id === id ? data : item))
      return data
    } catch (e) {
      base.error.value = e?.response?.data?.error ?? 'Failed to update review item'
      throw e
    }
  }

  /**
   * Approve one queue item as a track and remove it from the local queue.
   */
  async function approveAsTrack(id) {
    base.error.value = null
    try {
      const { data } = await api.approveReviewAsTrack(id)
      base.items.value = base.items.value.filter((item) => item._id !== id)
      base.total.value = Math.max(0, base.total.value - 1)
      return data
    } catch (e) {
      base.error.value = e?.response?.data?.error ?? 'Failed to approve review item'
      throw e
    }
  }

  /**
   * Approve one queue item as an album and remove it from the local queue.
   */
  async function approveAsAlbum(id) {
    base.error.value = null
    try {
      const { data } = await api.approveReviewAsAlbum(id)
      base.items.value = base.items.value.filter((item) => item._id !== id)
      base.total.value = Math.max(0, base.total.value - 1)
      return data
    } catch (e) {
      base.error.value = e?.response?.data?.error ?? 'Failed to approve review item'
      throw e
    }
  }

  return {
    items: base.items,
    total: base.total,
    page: base.page,
    sort: base.sort,
    selectedTags: base.selectedTags,
    loading: base.loading,
    error: base.error,
    totalPages: base.totalPages,
    fetchReview,
    updateReview,
    approveAsTrack,
    approveAsAlbum,
    toggleSelectedTag: base.toggleSelectedTag,
    resetPage: base.resetPage,
  }
})
