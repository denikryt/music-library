<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTracksStore } from '../stores/tracks'
import { useAlbumsStore } from '../stores/albums'
import TrackCard from '../components/tracks/TrackCard.vue'
import AlbumCard from '../components/albums/AlbumCard.vue'
import Toolbar from '../components/layout/Toolbar.vue'
import Pagination from '../components/layout/Pagination.vue'

const props = defineProps({ type: String })
const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const route = useRoute()

const store = computed(() => props.type === 'album' ? albumsStore : tracksStore)

function fetch() {
  if (props.type === 'album') albumsStore.fetchAlbums()
  else tracksStore.fetchTracks('track')
}

function onPageChange(p) {
  store.value.page = p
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
  <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 p-6">
    <template v-if="props.type === 'album'">
      <AlbumCard v-for="item in albumsStore.items" :key="item._id" :album="item" />
    </template>
    <template v-else>
      <TrackCard v-for="item in tracksStore.items" :key="item._id" :track="item" />
    </template>
  </div>
  <Pagination
    :total-pages="store.totalPages"
    :page="store.page"
    @update:page="onPageChange"
  />
</template>
