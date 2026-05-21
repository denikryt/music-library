import { ref, computed } from 'vue'
import { toggleGalleryTagFilter } from '../utils/galleryTagFilter.js'

/**
 * Shared collection store foundation.
 *
 * Tracks, albums, and review all carry the same paging, sorting, loading, and
 * tag-toggle mechanics. This factory keeps that behavior in one place while
 * allowing each concrete store to add its own collection-specific actions.
 */
export function createCollectionStore({ fetchPage, responseKey, defaultErrorMessage }) {
  const items = ref([])
  const total = ref(0)
  const page = ref(1)
  const sort = ref('desc')
  const selectedTags = ref([])
  const loading = ref(false)
  const error = ref(null)

  const totalPages = computed(() => Math.ceil(total.value / 50))

  /**
   * Load one page through the injected collection-specific fetcher.
   */
  async function fetchCollection(extraParams = {}) {
    loading.value = true
    error.value = null
    try {
      const { data } = await fetchPage({
        page: page.value,
        sort: sort.value,
        ...extraParams,
      })
      items.value = data[responseKey]
      total.value = data.total
      return data
    } catch (e) {
      error.value = e?.response?.data?.error ?? defaultErrorMessage
      throw e
    } finally {
      loading.value = false
    }
  }

  /**
   * Toggle one gallery/table tag filter with multi-select semantics.
   */
  function toggleSelectedTag(tag) {
    selectedTags.value = toggleGalleryTagFilter(selectedTags.value, tag)
  }

  /**
   * Reset paging back to the first page before one new fetch cycle.
   */
  function resetPage() {
    page.value = 1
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
    fetchCollection,
    resetPage,
    toggleSelectedTag,
  }
}
