<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import * as discordApi from '../../api/discord'

const props = defineProps({ track: Object, availableTags: Array })
const router = useRouter()

const selectedTags = ref([])
const channel = ref('')
const channels = ref([])
const submitting = ref(false)
const error = ref(null)
const MAX_TAGS = 5

const canSubmit = computed(() => channel.value !== '' && !submitting.value)

onMounted(async () => {
  try {
    const { data } = await discordApi.getChannels()
    channels.value = data
  } catch {
    // channels unavailable — user can still type manually
  }
})

function toggleTag(tag) {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter(t => t !== tag)
  } else if (selectedTags.value.length < MAX_TAGS) {
    selectedTags.value.push(tag)
  }
}

async function submit() {
  submitting.value = true
  error.value = null
  try {
    await discordApi.postMessage(props.track._id, {
      channel: channel.value,
      tags: selectedTags.value,
    })
    router.back()
  } catch (e) {
    error.value = e?.response?.data?.error ?? 'Failed to post'
    submitting.value = false
  }
}
</script>

<template>
  <div class="max-w-xl mx-auto p-6 space-y-4">
    <img v-if="track.thumbnail" :src="track.thumbnail" class="w-full rounded-lg object-cover" />
    <div>
      <p class="font-medium">{{ track.name }}</p>
      <p class="text-sm text-gray-400">{{ track.artist }}</p>
    </div>

    <div>
      <label class="block text-xs text-gray-400 mb-1">Channel</label>
      <select v-if="channels.length" v-model="channel" class="w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2">
        <option value="">Select channel...</option>
        <option v-for="ch in channels" :key="ch.id" :value="ch.id">{{ ch.name }}</option>
      </select>
      <input
        v-else
        v-model="channel"
        placeholder="Channel ID..."
        class="w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm outline-none"
      />
    </div>

    <div>
      <label class="block text-xs text-gray-400 mb-1">Tags (max {{ MAX_TAGS }})</label>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="tag in availableTags" :key="tag"
          @click="toggleTag(tag)"
          :class="[
            'px-3 py-1 rounded text-sm transition',
            selectedTags.includes(tag)
              ? 'bg-blue-600 text-white'
              : 'bg-[hsl(0,0%,18%)] text-gray-300 hover:bg-[hsl(0,0%,25%)]'
          ]"
        >{{ tag }}</button>
      </div>
      <p class="mt-1 text-xs text-gray-500">{{ selectedTags.length }}/{{ MAX_TAGS }} selected</p>
    </div>

    <p v-if="error" class="text-sm text-red-400">{{ error }}</p>

    <div class="flex gap-3">
      <button @click="$router.back()" class="flex-1 py-2 rounded bg-[hsl(0,0%,18%)]">Cancel</button>
      <button
        @click="submit"
        :disabled="!canSubmit"
        class="flex-1 py-2 rounded bg-blue-600 disabled:opacity-50"
      >{{ submitting ? 'Posting...' : 'Post' }}</button>
    </div>
  </div>
</template>
