<script setup>
import { computed } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useReviewStore } from '../../stores/review'
import { useRouter } from 'vue-router'

const props = defineProps({ type: String, view: String })
const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const reviewStore = useReviewStore()
const router = useRouter()

const store = computed(() => {
  if (props.type === 'album') return albumsStore
  if (props.type === 'review') return reviewStore
  return tracksStore
})

const title = computed(() => {
  if (props.type === 'album') return 'Albums'
  if (props.type === 'review') return 'Review'
  return 'Tracks'
})

const subtitle = computed(() => {
  if (props.type === 'review') {
    return props.view === 'gallery'
      ? 'Inspect pending review items'
      : 'Review and approve pending queue items'
  }
  return props.view === 'gallery' ? 'Browse your collection' : 'Manage your library items'
})

function onSortChange() {
  if (props.type === 'album') albumsStore.fetchAlbums()
  else if (props.type === 'review') reviewStore.fetchReview()
  else tracksStore.fetchTracks('track')
}

function toggleView() {
  const collectionPath = props.type === 'review' ? 'review' : `${props.type}s`
  if (props.view === 'gallery') router.push(`/list/${collectionPath}`)
  else router.push(`/${collectionPath}`)
}
</script>

<template>
  <div class="px-6 py-3 bg-[hsl(0,0%,10%)] border-t border-white/5">
    <div class="flex items-center justify-between mb-2">
      <div>
        <p class="font-semibold text-white">{{ title }}</p>
        <p class="text-xs text-gray-500">{{ subtitle }}</p>
      </div>
      <div class="flex items-center gap-2">
        <select
          v-model="store.sort"
          @change="onSortChange"
          class="bg-[hsl(0,0%,15%)] rounded px-2 py-1 text-sm"
        >
          <option value="desc">Newest</option>
          <option value="asc">Oldest</option>
        </select>
        <button @click="toggleView" class="text-sm px-3 py-1 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,25%)]">
          {{ view === 'gallery' ? 'List' : 'Gallery' }}
        </button>
      </div>
    </div>
  </div>
</template>
