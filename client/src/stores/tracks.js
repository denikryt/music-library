import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '../api/tracks'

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

  async function deleteTrack(id) {
    try {
      await api.deleteTrack(id)
      items.value = items.value.filter(t => t._id !== id)
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to delete track'
      throw e
    }
  }

  return { items, total, page, sort, selectedTags, includeUntagged, loading, error, totalPages, fetchTracks, addTrack, deleteTrack }
})
