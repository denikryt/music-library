<script setup>
import { useTracksStore } from '../../stores/tracks'
import { useRouter, useRoute } from 'vue-router'

const props = defineProps({ type: String, view: String })
const store = useTracksStore()
const router = useRouter()
const route = useRoute()

function toggleView() {
  if (props.view === 'gallery') {
    router.push(`/list/${props.type}s`)
  } else {
    router.push(`/${props.type}s`)
  }
}
</script>

<template>
  <div class="flex items-center gap-3 px-6 py-2 bg-[hsl(0,0%,10%)] border-t border-white/5">
    <select
      v-model="store.sort"
      @change="store.fetchTracks(props.type)"
      class="bg-[hsl(0,0%,15%)] rounded px-2 py-1 text-sm"
    >
      <option value="desc">Newest</option>
      <option value="asc">Oldest</option>
    </select>
    <button @click="toggleView" class="text-sm px-3 py-1 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,25%)]">
      {{ view === 'gallery' ? 'List view' : 'Gallery view' }}
    </button>
  </div>
</template>
