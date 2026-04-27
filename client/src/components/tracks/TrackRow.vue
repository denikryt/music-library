<script setup>
import { useTracksStore } from '../../stores/tracks'
import { useRouter } from 'vue-router'

const props = defineProps({ track: Object })
const store = useTracksStore()
const router = useRouter()
</script>

<template>
  <tr class="border-b border-white/5 hover:bg-white/5 transition">
    <td class="px-4 py-2">
      <img v-if="track.thumbnail" :src="track.thumbnail" class="w-10 h-10 object-cover rounded" />
      <div v-else class="w-10 h-10 rounded bg-[hsl(0,0%,18%)]" />
    </td>
    <td class="px-4 py-2 text-sm">{{ track.title }}</td>
    <td class="px-4 py-2 text-sm text-gray-400">{{ track.artist }}</td>
    <td class="px-4 py-2">
      <div class="flex flex-wrap gap-1">
        <span v-for="tag in track.tags" :key="tag" class="text-xs bg-[hsl(0,0%,20%)] rounded px-1.5 py-0.5">{{ tag }}</span>
      </div>
    </td>
    <td class="px-4 py-2 text-right">
      <button @click="router.push(`/edit/${track._id}`)" class="text-sm mr-2 text-blue-400 hover:text-blue-300">Edit</button>
      <button @click="store.deleteTrack(track._id)" class="text-sm text-red-400 hover:text-red-300">Delete</button>
    </td>
  </tr>
</template>
