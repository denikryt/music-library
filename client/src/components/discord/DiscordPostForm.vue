<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import * as discordApi from '../../api/discord'

const props = defineProps({ track: Object, availableTags: Array })
const router = useRouter()

const selectedTags = ref([])
const channel = ref('')
const MAX_TAGS = 5

const canSubmit = computed(() => channel.value !== '')

function toggleTag(tag) {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter(t => t !== tag)
  } else if (selectedTags.value.length < MAX_TAGS) {
    selectedTags.value.push(tag)
  }
}

async function submit() {
  await discordApi.postMessage(props.track._id, {
    channel: channel.value,
    tags: selectedTags.value,
  })
  router.back()
}
</script>

<template>
  <div class="max-w-xl mx-auto p-6 space-y-4">
    <img :src="track.thumbnail" class="w-full rounded-lg" />

    <select v-model="channel" class="w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2">
      <option value="">Select channel...</option>
    </select>

    <div class="flex flex-wrap gap-2">
      <button
        v-for="tag in availableTags" :key="tag"
        @click="toggleTag(tag)"
        :class="[
          'px-3 py-1 rounded text-sm transition',
          selectedTags.includes(tag)
            ? 'bg-blue-600 text-white'
            : 'bg-[hsl(0,0%,18%)] text-gray-300'
        ]"
      >
        {{ tag }}
      </button>
    </div>
    <p class="text-xs text-gray-500">{{ selectedTags.length }}/{{ MAX_TAGS }} tags selected</p>

    <div class="flex gap-3">
      <button @click="$router.back()" class="flex-1 py-2 rounded bg-[hsl(0,0%,18%)]">Cancel</button>
      <button @click="submit" :disabled="!canSubmit" class="flex-1 py-2 rounded bg-blue-600 disabled:opacity-50">Post</button>
    </div>
  </div>
</template>
