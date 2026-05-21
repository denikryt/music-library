import { ref } from 'vue'
import * as albumsApi from '../api/albums'
import { getCollectionDefinition } from '../catalog/collectionRegistry.js'

/**
 * Item detail loader composable.
 *
 * The composable centralizes collection-aware item fetches so detail-like views
 * no longer depend on a shared `/api/items/:id` fallback.
 */
export function useItemDetailLoader({ tagsStore, effectiveReadOnlyRef }) {
  const item = ref(null)
  const loading = ref(true)
  const error = ref(null)
  const albumTags = ref([])

  /**
   * Load one explicit collection item and any optional tag metadata.
   */
  async function loadItem({ collection, id }) {
    loading.value = true
    error.value = null
    albumTags.value = []

    try {
      const definition = getCollectionDefinition(collection)
      const tasks = [definition.fetchItemById(id)]
      if (!effectiveReadOnlyRef.value) {
        tasks.push(tagsStore.fetchTags())
      }

      const [{ data }] = await Promise.all(tasks)
      item.value = data

      const albumUrl = typeof data.album_url === 'string' ? data.album_url : ''
      if (!effectiveReadOnlyRef.value && albumUrl && !albumUrl.toLowerCase().includes('unknown')) {
        try {
          const { data: album } = await albumsApi.getAlbumByUrl(albumUrl)
          albumTags.value = album?.tags ?? []
        } catch {
          // Album tags are optional enrichment for the edit form only.
        }
      }
    } catch {
      error.value = 'Failed to load item'
      item.value = null
    } finally {
      loading.value = false
    }
  }

  return {
    albumTags,
    error,
    item,
    loadItem,
    loading,
  }
}
