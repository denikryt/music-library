<script setup>
import { onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTracksStore } from '../stores/tracks'
import { useAlbumsStore } from '../stores/albums'
import TrackRow from '../components/tracks/TrackRow.vue'
import Toolbar from '../components/layout/Toolbar.vue'
import Pagination from '../components/layout/Pagination.vue'

const props = defineProps({ type: String })
const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const route = useRoute()

const store = props.type === 'album' ? albumsStore : tracksStore
const fetchFn = props.type === 'album'
  ? () => albumsStore.fetchAlbums()
  : () => tracksStore.fetchTracks('track')

onMounted(fetchFn)
watch(() => route.path, fetchFn)
</script>

<template>
  <Toolbar :type="props.type" view="table" />
  <div v-if="store.loading" class="flex items-center justify-center py-20 text-gray-400">
    Loading...
  </div>
  <table v-else class="w-full">
    <thead>
      <tr class="text-left text-xs text-gray-400 border-b border-white/10">
        <th class="px-4 py-2 w-14"></th>
        <th class="px-4 py-2">Title</th>
        <th class="px-4 py-2">Artist</th>
        <th class="px-4 py-2">Tags</th>
        <th class="px-4 py-2"></th>
      </tr>
    </thead>
    <tbody>
      <TrackRow v-for="item in store.items" :key="item._id" :track="item" />
    </tbody>
  </table>
  <Pagination
    :total-pages="store.totalPages"
    :page="store.page"
    @update:page="(p) => { store.page = p; fetchFn() }"
  />
</template>
