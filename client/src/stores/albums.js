import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '../api/albums'

export const useAlbumsStore = defineStore('albums', () => {
  const items = ref([])
  const total = ref(0)
  const page = ref(1)
  const sort = ref('desc')
  const loading = ref(false)

  const totalPages = computed(() => Math.ceil(total.value / 50))

  async function fetchAlbums() {
    loading.value = true
    const { data } = await api.getAlbums({ page: page.value, sort: sort.value })
    items.value = data.albums
    total.value = data.total
    loading.value = false
  }

  async function deleteAlbum(id) {
    await api.deleteAlbum(id)
    items.value = items.value.filter(a => a._id !== id)
  }

  return { items, total, page, sort, loading, totalPages, fetchAlbums, deleteAlbum }
})
