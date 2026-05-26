<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import TagChipList from '../tags/TagChipList.vue'
import { buildGalleryItemPath } from '../../utils/itemCardNavigation.js'

const props = defineProps({
  album: Object,
  collection: { type: String, default: 'album' },
  selectedTags: { type: Array, default: () => [] },
})
const emit = defineEmits(['toggle-tag'])
const router = useRouter()
const authStore = useAuthStore()

/**
 * Compute the correct album detail route for guest and admin viewers.
 */
const detailPath = computed(() => buildGalleryItemPath(
  props.album._id,
  authStore.authenticated,
  { collection: props.collection },
))

/**
 * Open the shared edit screen directly from one album card click.
 */
function openEditForm() {
  router.push(detailPath.value)
}

/**
 * Preserve keyboard access for the album card click target.
 */
function onCardKeydown(event) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    openEditForm()
  }
}
</script>

<template>
  <div
    role="button"
    tabindex="0"
    class="w-full cursor-pointer rounded-lg bg-[hsl(0,0%,12%)] overflow-hidden text-left transition hover:bg-[hsl(0,0%,14%)]"
    @click="openEditForm"
    @keydown="onCardKeydown"
  >
    <img
      v-if="album.thumbnail"
      :src="album.thumbnail"
      :alt="album.name"
      class="w-full aspect-square cursor-pointer object-cover"
    />
    <div v-else class="w-full aspect-square bg-[hsl(0,0%,18%)]" />
    <div class="p-2">
      <p class="text-sm font-medium truncate">{{ album.name }}</p>
      <p class="text-xs text-gray-400 truncate">{{ album.artist }}</p>
      <TagChipList
        v-if="album.tags?.length"
        :tags="album.tags"
        :selected-tags="selectedTags"
        container-class="flex flex-wrap gap-1 pt-1"
        chip-class="cursor-pointer rounded px-1.5 py-0.5 text-xs transition hover:brightness-110"
        @toggle-tag="emit('toggle-tag', $event)"
      />
    </div>
  </div>
</template>
