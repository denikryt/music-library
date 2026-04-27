import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'

export const useTagsStore = defineStore('tags', () => {
  const tags = ref([])

  async function fetchTags() {
    const { data } = await axios.get('/api/tags')
    tags.value = data
  }

  return { tags, fetchTags }
})
