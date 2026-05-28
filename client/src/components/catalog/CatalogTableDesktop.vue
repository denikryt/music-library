<script setup>
/**
 * Render the desktop catalog table with explicit column headers.
 *
 * Desktop keeps the multi-column table contract, including the track-only tag
 * filter trigger in the header and the admin action column when a session is
 * active.
 */
import { computed } from 'vue'
import { useAuthStore } from '../../stores/auth'
import CatalogTableRowDesktop from './CatalogTableRowDesktop.vue'

const props = defineProps({
  items: {
    type: Array,
    required: true,
  },
  collection: {
    type: String,
    required: true,
  },
  showAlbum: {
    type: Boolean,
    required: true,
  },
  hasActiveFilter: {
    type: Boolean,
    required: true,
  },
})

const emit = defineEmits(['toggle-filter'])
const authStore = useAuthStore()

/**
 * Detect the track collection so the header can expose the track-only filter
 * trigger without leaking that control into albums or review.
 */
const isTrack = computed(() => props.collection === 'track')
</script>

<template>
  <table class="hidden w-full table-fixed md:table">
    <thead>
      <tr class="border-b border-white/10 text-left text-xs text-gray-400">
        <th class="w-14 px-4 py-2"></th>
        <th class="px-4 py-2">Name</th>
        <th class="px-4 py-2">
          <button
            v-if="isTrack"
            class="flex items-center gap-1 transition hover:text-white"
            @click="emit('toggle-filter')"
          >
            Tags
            <span
              v-if="props.hasActiveFilter"
              class="inline-block h-1.5 w-1.5 rounded-full bg-blue-400"
            />
          </button>
          <span v-else>Tags</span>
        </th>
        <th class="px-4 py-2">Artist</th>
        <th v-if="props.showAlbum" class="px-4 py-2">Album</th>
        <th class="px-4 py-2">Published</th>
        <th v-if="authStore.authenticated" class="px-4 py-2"></th>
      </tr>
    </thead>
    <tbody>
      <CatalogTableRowDesktop
        v-for="item in props.items"
        :key="`${props.collection}:${item._id}`"
        :track="item"
        :collection="props.collection"
        :show-album="props.showAlbum"
      />
    </tbody>
  </table>
</template>
