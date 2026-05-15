<script setup>
import { ref } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useAuthStore } from '../../stores/auth'
import { useRouter } from 'vue-router'
import { tagColor } from '../../utils/tagColor.js'
import ConfirmDialog from '../ui/ConfirmDialog.vue'

const props = defineProps({ track: Object })
const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const authStore = useAuthStore()
const router = useRouter()
const confirmVisible = ref(false)

async function doDelete() {
  confirmVisible.value = false
  try {
    await tracksStore.deleteTrack(props.track._id)
  } catch {
    await albumsStore.deleteAlbum(props.track._id)
  }
}
</script>

<template>
  <div class="bg-[hsl(0,0%,12%)] rounded-lg overflow-hidden group relative">
    <img
      v-if="track.thumbnail"
      :src="track.thumbnail"
      :alt="track.name"
      class="w-full aspect-square object-cover"
    />
    <div v-else class="w-full aspect-square bg-[hsl(0,0%,18%)]" />

    <div class="p-2 space-y-1">
      <p class="text-sm font-medium truncate">{{ track.name }}</p>
      <p class="text-xs text-gray-400 truncate">{{ track.artist }}</p>
      <div v-if="track.tags?.length" class="flex flex-wrap gap-1 pt-0.5">
        <span
          v-for="tag in track.tags" :key="tag"
          :style="tagColor(tag)"
          class="text-xs rounded px-1.5 py-0.5"
        >{{ tag }}</span>
      </div>
    </div>

    <div
      v-if="authStore.authenticated"
      class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2"
    >
      <button @click="router.push(`/edit/${track._id}`)" class="px-3 py-1.5 rounded bg-white/20 hover:bg-white/30 text-sm">Edit</button>
      <button @click="router.push(`/post/${track._id}`)" class="px-3 py-1.5 rounded bg-purple-600/70 hover:bg-purple-600 text-sm">Post</button>
      <button @click="confirmVisible = true" class="px-3 py-1.5 rounded bg-red-600/70 hover:bg-red-600 text-sm">Delete</button>
    </div>
  </div>

  <ConfirmDialog
    message="Delete this item? This cannot be undone."
    :visible="confirmVisible"
    @confirm="doDelete"
    @cancel="confirmVisible = false"
  />
</template>
