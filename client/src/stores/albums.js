import { defineStore } from 'pinia'
import * as api from '../api/albums'
import { createCollectionStore } from './createCollectionStore.js'

/**
 * Album catalog state shared across gallery and table views.
 *
 * Album filters mirror track filters so tag-driven navigation behaves the same
 * regardless of which collection the user is browsing.
 */
export const useAlbumsStore = defineStore('albums', () => {
  const base = createCollectionStore({
    fetchPage: (params) => api.getAlbums(params),
    responseKey: 'albums',
    defaultErrorMessage: 'Failed to load albums',
  })

  /**
   * Load albums with the current pagination, sorting, and tag filter state.
   */
  async function fetchAlbums() {
    return base.fetchCollection({
      tags: base.selectedTags.value.join(','),
    })
  }

  /**
   * Delete one album and remove it from the currently visible page.
   */
  async function deleteAlbum(id) {
    try {
      await api.deleteAlbum(id)
      base.items.value = base.items.value.filter(a => a._id !== id)
    } catch (e) {
      base.error.value = e?.response?.data?.error ?? 'Failed to delete album'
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
    fetchAlbums,
    deleteAlbum,
    toggleSelectedTag: base.toggleSelectedTag,
    resetPage: base.resetPage,
  }
})
