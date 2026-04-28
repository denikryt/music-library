<script setup>
import { computed, onMounted, watch } from 'vue'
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
  <Toolbar :type="props.type" view="table" />
  <p v-if="store.error" class="px-6 py-4 text-sm text-red-400">{{ store.error }}</p>
  <div v-else-if="store.loading" class="flex items-center justify-center py-20 text-gray-400">
    Loading...
  </div>
  <template v-else>
    <div v-if="store.items.length === 0" class="flex items-center justify-center py-20 text-gray-500">
      No items found
    </div>
    <table v-else class="w-full">
      <thead>
        <tr class="text-left text-xs text-gray-400 border-b border-white/10">
          <th class="px-4 py-2 w-14"></th>
          <th class="px-4 py-2">Name</th>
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
      @update:page="onPageChange"
    />
  </template>
</template>
