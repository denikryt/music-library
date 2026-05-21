<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTracksStore } from '../stores/tracks'
import { useAlbumsStore } from '../stores/albums'
import { useReviewStore } from '../stores/review'
import TrackCard from '../components/tracks/TrackCard.vue'
import AlbumCard from '../components/albums/AlbumCard.vue'
import Toolbar from '../components/layout/Toolbar.vue'
import Pagination from '../components/layout/Pagination.vue'
import { createCollectionRegistry } from '../catalog/collectionRegistry.js'
import { isAlbumLikeItem } from '../utils/itemCardNavigation.js'

const props = defineProps({ type: String })
const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const reviewStore = useReviewStore()
const route = useRoute()
const registry = createCollectionRegistry({
  tracksStore,
  albumsStore,
  reviewStore,
})

const collectionEntry = computed(() => registry[props.type] || registry.track)
const store = computed(() => collectionEntry.value.store)

/**
 * Load the correct dataset for the current gallery mode.
 */
function fetch() {
  return collectionEntry.value.fetch()
}

/**
 * Move gallery pagination through the currently active dataset.
 */
function onPageChange(p) {
  store.value.page = p
  fetch()
}

/**
 * Toggle one clicked tag chip and reload the gallery from page one.
 *
 * The track store owns the shared filter state so table and gallery views stay
 * consistent when the user switches between them.
 */
function onToggleTrackTag(tag) {
  collectionEntry.value.toggleTag(tag)
  collectionEntry.value.resetPage()
  fetch()
}

/**
 * Toggle one album tag chip and reload the current album gallery page set.
 */
function onToggleAlbumTag(tag) {
  collectionEntry.value.toggleTag(tag)
  collectionEntry.value.resetPage()
  fetch()
}

/**
 * Toggle one review tag and reload the queue from the first page.
 */
function onToggleReviewTag(tag) {
  collectionEntry.value.toggleTag(tag)
  collectionEntry.value.resetPage()
  fetch()
}

onMounted(fetch)
watch(() => route.path, fetch)
</script>

<template>
  <Toolbar :type="props.type" view="gallery" />
  <p v-if="store.error" class="px-6 py-4 text-sm text-red-400">{{ store.error }}</p>
  <div v-else-if="store.loading" class="flex items-center justify-center py-20 text-gray-400">
    Loading...
  </div>
  <div v-else-if="store.items.length === 0" class="flex items-center justify-center py-20 text-gray-500">
    No items found
  </div>
  <div v-else class="grid grid-cols-2 gap-2 p-2 sm:gap-4 sm:p-6 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
    <template v-if="props.type === 'album'">
      <AlbumCard
        v-for="item in albumsStore.items"
        :key="item._id"
        :album="item"
        :selected-tags="albumsStore.selectedTags"
        @toggle-tag="onToggleAlbumTag"
      />
    </template>
    <template v-else-if="props.type === 'review'">
      <template v-for="item in reviewStore.items" :key="item._id">
        <AlbumCard
          v-if="isAlbumLikeItem(item)"
          :album="item"
          :collection="'review'"
          :selected-tags="reviewStore.selectedTags"
          @toggle-tag="onToggleReviewTag"
        />
        <TrackCard
          v-else
          :track="item"
          :collection="'review'"
          :selected-tags="reviewStore.selectedTags"
          @toggle-tag="onToggleReviewTag"
        />
      </template>
    </template>
    <template v-else>
      <TrackCard
        v-for="item in tracksStore.items"
        :key="item._id"
        :track="item"
        :selected-tags="tracksStore.selectedTags"
        @toggle-tag="onToggleTrackTag"
      />
    </template>
  </div>
  <Pagination
    :total-pages="store.totalPages"
    :page="store.page"
    @update:page="onPageChange"
  />
</template>
