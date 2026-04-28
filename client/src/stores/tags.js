import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'

export const useTagsStore = defineStore('tags', () => {
  const tags = ref([])
  const error = ref(null)

  async function fetchTags() {
    error.value = null
    try {
      const { data } = await axios.get('/api/tags')
      tags.value = data
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to load tags'
    }
  }

  return { tags, error, fetchTags }
})
