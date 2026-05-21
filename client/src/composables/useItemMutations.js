import { ref } from 'vue'
import { getCollectionDefinition } from '../catalog/collectionRegistry.js'

/**
 * Collection-aware item mutation composable.
 *
 * The composable keeps save/delete behavior explicit per collection while
 * exposing one small orchestration surface to the edit-like views.
 */
export function useItemMutations() {
  const saving = ref(false)
  const error = ref(null)

  /**
   * Persist one item through its explicit collection API.
   */
  async function saveItem({ collection, id, payload }) {
    saving.value = true
    error.value = null
    try {
      const definition = getCollectionDefinition(collection)
      await definition.updateItem(id, payload)
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to save'
      throw e
    } finally {
      saving.value = false
    }
  }

  /**
   * Delete one item through its explicit collection API.
   */
  async function deleteItem({ collection, id }) {
    try {
      const definition = getCollectionDefinition(collection)
      await definition.deleteItem(id)
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to delete'
      throw e
    }
  }

  return {
    deleteItem,
    error,
    saveItem,
    saving,
  }
}
