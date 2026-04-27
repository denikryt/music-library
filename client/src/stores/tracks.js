import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as api from '../api/tracks'

export const useTracksStore = defineStore('tracks', () => {
  const items = ref([])
  const total = ref(0)
  const page = ref(1)
  const sort = ref('desc')
  const selectedTags = ref([])
  const loading = ref(false)

  const totalPages = computed(() => Math.ceil(total.value / 50))

  async function fetchTracks(type = 'track') {
    loading.value = true
    const { data } = await api.getTracks({
      page: page.value,
      sort: sort.value,
      tags: selectedTags.value.join(','),
      type,
    })
    items.value = data.tracks
    total.value = data.total
    loading.value = false
  }

  async function addTrack(url) {
    await api.createTrack(url)
    await fetchTracks()
  }

  async function deleteTrack(id) {
    await api.deleteTrack(id)
    items.value = items.value.filter(t => t._id !== id)
  }

  return { items, total, page, sort, selectedTags, loading, totalPages, fetchTracks, addTrack, deleteTrack }
})
