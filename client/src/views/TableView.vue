<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTracksStore } from '../stores/tracks'
import { useAlbumsStore } from '../stores/albums'
import { useReviewStore } from '../stores/review'
import { useTagsStore } from '../stores/tags'
import { useAuthStore } from '../stores/auth'
import TrackRow from '../components/tracks/TrackRow.vue'
import Toolbar from '../components/layout/Toolbar.vue'
import Pagination from '../components/layout/Pagination.vue'
import { createCollectionRegistry } from '../catalog/collectionRegistry.js'
import { useCollectionTagFiltering } from '../composables/useCollectionTagFiltering.js'

const props = defineProps({ type: String })
const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const reviewStore = useReviewStore()
const tagsStore = useTagsStore()
const authStore = useAuthStore()
const route = useRoute()
const registry = createCollectionRegistry({
  tracksStore,
  albumsStore,
  reviewStore,
})

const collectionEntry = computed(() => registry[props.type] || registry.track)
const store = computed(() => collectionEntry.value.store)
const isTrack = computed(() => props.type === 'track')
const isReview = computed(() => props.type === 'review')

/**
 * Expose the active collection's selected tag array directly to table rows.
 *
 * Rows are keyed by this value so tag chip styling cannot lag behind a filter
 * change even when the visible dataset is replaced by an async fetch.
 */
const selectedTags = computed(() => store.value.selectedTags)
const selectedTagKey = computed(() => selectedTags.value.join('|'))

// tag filter state (only for tracks)
const filterOpen = ref(false)
const filterTagSearch = ref('')
const hasActiveFilter = computed(() =>
  tracksStore.selectedTags.length > 0 || tracksStore.includeUntagged
)
const filteredTagOptions = computed(() =>
  tagsStore.tags.filter(t => t.toLowerCase().includes(filterTagSearch.value.toLowerCase()))
)

function toggleFilterTag(tag) {
  const idx = tracksStore.selectedTags.indexOf(tag)
  if (idx === -1) tracksStore.selectedTags.push(tag)
  else tracksStore.selectedTags.splice(idx, 1)
}

function applyFilter() {
  tracksStore.page = 1
  fetch()
  filterOpen.value = false
}

function clearFilter() {
  tracksStore.selectedTags = []
  tracksStore.includeUntagged = false
  filterTagSearch.value = ''
  tracksStore.page = 1
  fetch()
  filterOpen.value = false
}

function fetch() {
  return collectionEntry.value.fetch()
}

const { onToggleTag } = useCollectionTagFiltering({
  collectionEntryRef: collectionEntry,
  isTrackRef: isTrack,
  tracksStore,
  fetch,
})

function onPageChange(p) {
  store.value.page = p
  fetch()
}

onMounted(async () => {
  await tagsStore.fetchTags()
  fetch()
})
watch(() => route.path, fetch)
</script>

<template>
  <Toolbar :type="props.type" view="table" />
  <p v-if="store.error" class="px-6 py-4 text-sm text-red-400">{{ store.error }}</p>
  <div v-else-if="store.loading" class="flex items-center justify-center py-20 text-gray-400">
    Loading...
  </div>
  <template v-else>
    <div v-if="store.items.length === 0" class="flex items-center justify-center py-20 text-gray-500">
      No items found
    </div>
    <div v-else class="relative">
      <table class="w-full">
        <thead>
          <tr class="text-left text-xs text-gray-400 border-b border-white/10">
            <th class="px-4 py-2 w-14"></th>
            <th class="px-4 py-2">Name</th>
            <th class="px-4 py-2">
              <button
                v-if="isTrack"
                @click="filterOpen = !filterOpen"
                class="flex items-center gap-1 hover:text-white transition"
              >
                Tags
                <span v-if="hasActiveFilter" class="w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              </button>
              <span v-else-if="isReview">Tags</span>
              <span v-else>Tags</span>
            </th>
            <th class="px-4 py-2">Artist</th>
            <th v-if="isTrack" class="px-4 py-2">Album</th>
            <th class="px-4 py-2">Published</th>
            <th v-if="authStore.authenticated" class="px-4 py-2"></th>
          </tr>
        </thead>
        <tbody>
          <TrackRow
            v-for="item in store.items"
            :key="`${props.type}:${item._id}:${selectedTagKey}`"
            :track="item"
            :collection="props.type"
            :selected-tags="selectedTags"
            :show-album="isTrack || (isReview && !item.type?.toLowerCase().includes('album'))"
            :toggle-tag-handler="onToggleTag"
            @toggle-tag="onToggleTag"
          />
        </tbody>
      </table>

      <!-- Tag filter popover -->
      <div
        v-if="filterOpen && isTrack"
        class="absolute top-10 left-36 z-30 w-72 bg-[hsl(0,0%,12%)] border border-white/10 rounded-xl shadow-xl"
      >
        <div class="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <p class="text-sm font-medium">Filter by tags</p>
          <button @click="filterOpen = false" class="text-gray-400 hover:text-white text-lg leading-none">×</button>
        </div>
        <div class="px-4 py-3 space-y-3">
          <label class="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" v-model="tracksStore.includeUntagged" class="rounded" />
            <span>Without tags</span>
          </label>
          <input
            v-model="filterTagSearch"
            placeholder="Search tags..."
            class="w-full bg-[hsl(0,0%,18%)] rounded px-3 py-1.5 text-sm outline-none"
          />
          <div class="max-h-48 overflow-y-auto space-y-1">
            <label
              v-for="tag in filteredTagOptions" :key="tag"
              class="flex items-center gap-2 text-sm cursor-pointer hover:text-white"
            >
              <input
                type="checkbox"
                :checked="tracksStore.selectedTags.includes(tag)"
                @change="toggleFilterTag(tag)"
                class="rounded"
              />
              <span>{{ tag }}</span>
            </label>
            <p v-if="!filteredTagOptions.length" class="text-xs text-gray-500">No tags found</p>
          </div>
        </div>
        <div class="flex gap-2 px-4 py-3 border-t border-white/10">
          <button @click="clearFilter" class="flex-1 py-1.5 rounded bg-[hsl(0,0%,20%)] text-sm hover:bg-[hsl(0,0%,26%)]">Clear</button>
          <button @click="applyFilter" class="flex-1 py-1.5 rounded bg-blue-600 text-sm hover:bg-blue-500">Done</button>
        </div>
      </div>
    </div>

    <Pagination
      :total-pages="store.totalPages"
      :page="store.page"
      @update:page="onPageChange"
    />
  </template>
</template>
