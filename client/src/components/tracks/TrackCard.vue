<script setup>
import { useTracksStore } from '../../stores/tracks'
import { useRouter } from 'vue-router'

const props = defineProps({ track: Object })
const store = useTracksStore()
const router = useRouter()
</script>

<template>
  <div class="bg-[hsl(0,0%,12%)] rounded-lg overflow-hidden group relative">
    <img
      v-if="track.thumbnail"
      :src="track.thumbnail"
      :alt="track.title"
      class="w-full aspect-square object-cover"
    />
    <div v-else class="w-full aspect-square bg-[hsl(0,0%,18%)]" />
    <div class="p-2">
      <p class="text-sm font-medium truncate">{{ track.title }}</p>
      <p class="text-xs text-gray-400 truncate">{{ track.artist }}</p>
    </div>
    <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
      <button
        @click="router.push(`/edit/${track._id}`)"
        class="px-3 py-1.5 rounded bg-white/20 hover:bg-white/30 text-sm"
      >Edit</button>
      <button
        @click="store.deleteTrack(track._id)"
        class="px-3 py-1.5 rounded bg-red-600/70 hover:bg-red-600 text-sm"
      >Delete</button>
    </div>
  </div>
</template>
