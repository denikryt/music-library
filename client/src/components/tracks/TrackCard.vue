<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import CollectionTagChips from '../tags/CollectionTagChips.vue'
import { buildGalleryItemPath } from '../../utils/itemCardNavigation.js'

const props = defineProps({
  track: Object,
  collection: { type: String, default: 'track' },
})
const router = useRouter()
const authStore = useAuthStore()

/**
 * Compute the correct detail route for the current viewer role.
 */
const detailPath = computed(() => buildGalleryItemPath(
  props.track._id,
  authStore.authenticated,
  { collection: props.collection },
))

/**
 * Open the edit screen from the gallery card body.
 */
function openEditForm() {
  router.push(detailPath.value)
}

/**
 * Mirror button-like keyboard behavior for the clickable gallery card shell.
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
      v-if="track.thumbnail"
      :src="track.thumbnail"
      :alt="track.name"
      class="w-full aspect-square cursor-pointer object-cover"
    />
    <div v-else class="w-full aspect-square bg-[hsl(0,0%,18%)]" />

    <div class="p-2 space-y-1">
      <p class="text-sm font-medium truncate">{{ track.name }}</p>
      <p class="text-xs text-gray-400 truncate">{{ track.artist }}</p>
      <CollectionTagChips
        v-if="track.tags?.length"
        :tags="track.tags"
        :collection="collection"
        container-class="flex flex-wrap gap-1 pt-0.5"
        chip-class="cursor-pointer text-xs rounded px-1.5 py-0.5 transition hover:brightness-110"
      />
    </div>
  </div>
</template>
