import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '../api/albums'

export const useAlbumsStore = defineStore('albums', () => {
  const items = ref([])
  const total = ref(0)
  const page = ref(1)
  const sort = ref('desc')
  const loading = ref(false)
  const error = ref(null)

  const totalPages = computed(() => Math.ceil(total.value / 50))

  async function fetchAlbums() {
    loading.value = true
    error.value = null
    try {
      const { data } = await api.getAlbums({ page: page.value, sort: sort.value })
      items.value = data.albums
      total.value = data.total
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to load albums'
    } finally {
      loading.value = false
    }
  }

  async function deleteAlbum(id) {
    try {
      await api.deleteAlbum(id)
      items.value = items.value.filter(a => a._id !== id)
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to delete album'
      throw e
    }
  }

  return { items, total, page, sort, loading, error, totalPages, fetchAlbums, deleteAlbum }
})
