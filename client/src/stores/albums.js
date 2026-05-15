import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '../api/albums'
import { toggleGalleryTagFilter } from '../utils/galleryTagFilter.js'

/**
 * Album catalog state shared across gallery and table views.
 *
 * Album filters mirror track filters so tag-driven navigation behaves the same
 * regardless of which collection the user is browsing.
 */
export const useAlbumsStore = defineStore('albums', () => {
  const items = ref([])
  const total = ref(0)
  const page = ref(1)
  const sort = ref('desc')
  const selectedTags = ref([])
  const loading = ref(false)
  const error = ref(null)

  const totalPages = computed(() => Math.ceil(total.value / 50))

  /**
   * Load albums with the current pagination, sorting, and tag filter state.
   */
  async function fetchAlbums() {
    loading.value = true
    error.value = null
    try {
      const { data } = await api.getAlbums({
        page: page.value,
        sort: sort.value,
        tags: selectedTags.value,
      })
      items.value = data.albums
      total.value = data.total
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to load albums'
    } finally {
      loading.value = false
    }
  }

  /**
   * Delete one album and remove it from the currently visible page.
   */
  async function deleteAlbum(id) {
    try {
      await api.deleteAlbum(id)
      items.value = items.value.filter(a => a._id !== id)
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to delete album'
      throw e
    }
  }

  /**
   * Toggle one active album tag in the same multi-select way as track tags.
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
    fetchAlbums,
    deleteAlbum,
    toggleSelectedTag,
  }
})
