<script setup>
import { computed } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useReviewStore } from '../../stores/review'
import { useRouter } from 'vue-router'
import { setStoredCatalogViewMode } from '../../utils/catalogViewMode.js'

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

const isDescending = computed(() => store.value.sort === 'desc')

/**
 * Flip the current sort order and immediately reload the visible collection.
 */
function toggleSort() {
  store.value.sort = isDescending.value ? 'asc' : 'desc'
  onSortChange()
}

function onSortChange() {
  if (props.type === 'album') albumsStore.fetchAlbums()
  else if (props.type === 'review') reviewStore.fetchReview()
  else tracksStore.fetchTracks('track')
}

function toggleView() {
  const collectionPath = props.type === 'review' ? 'review' : `${props.type}s`
  const nextView = props.view === 'gallery' ? 'table' : 'gallery'
  setStoredCatalogViewMode(nextView)
  if (nextView === 'table') router.push(`/list/${collectionPath}`)
  else router.push(`/${collectionPath}`)
}
</script>

<template>
  <div class="px-6 py-3 bg-[hsl(0,0%,10%)] border-t border-white/5">
    <div class="flex items-center justify-between">
      <div>
        <p class="font-semibold text-white">{{ title }}</p>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          aria-label="Toggle sort order"
          :title="isDescending ? 'Newest first' : 'Oldest first'"
          class="flex h-9 w-9 items-center justify-center rounded bg-[hsl(0,0%,18%)] text-gray-200 transition hover:bg-[hsl(0,0%,24%)]"
          @click="toggleSort"
        >
          <svg
            v-if="isDescending"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            class="h-5 w-5"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 6h10M7 11h7M7 16h4" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M17 14v6m0 0l-2.5-2.5M17 20l2.5-2.5" />
          </svg>
          <svg
            v-else
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            class="h-5 w-5"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 8h4M7 13h7M7 18h10" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M17 10V4m0 0l-2.5 2.5M17 4l2.5 2.5" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Toggle view mode"
          :title="view === 'gallery' ? 'Gallery view' : 'Table view'"
          class="flex h-9 w-9 items-center justify-center rounded bg-[hsl(0,0%,18%)] text-gray-200 transition hover:bg-[hsl(0,0%,24%)]"
          @click="toggleView"
        >
          <svg
            v-if="view === 'gallery'"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="h-5 w-5"
          >
            <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
          </svg>
          <svg
            v-else
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            class="h-5 w-5"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 7h14M5 12h14M5 17h14" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 7h.01M3 12h.01M3 17h.01" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>
