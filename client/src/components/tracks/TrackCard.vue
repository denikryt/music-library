<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { galleryTagStyle, isGalleryTagSelected } from '../../utils/galleryTagFilter.js'
import { buildGalleryItemPath } from '../../utils/itemCardNavigation.js'

const props = defineProps({
  track: Object,
  collection: { type: String, default: 'track' },
  selectedTags: { type: Array, default: () => [] },
})
const emit = defineEmits(['toggle-tag'])
const router = useRouter()
const authStore = useAuthStore()

/**
 * Build a small style accessor so each chip can reflect active filter state.
 */
const tagStyles = computed(() => {
  const styles = new Map()
  for (const tag of props.track.tags || []) {
    styles.set(
      tag,
      galleryTagStyle(tag, isGalleryTagSelected(props.selectedTags, tag)),
    )
  }
  return styles
})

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
 * Toggle one clicked tag without triggering the card-level navigation.
 */
function toggleTag(tag) {
  emit('toggle-tag', tag)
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
      <div v-if="track.tags?.length" class="flex flex-wrap gap-1 pt-0.5">
        <button
          v-for="tag in track.tags" :key="tag"
          type="button"
          :style="tagStyles.get(tag)"
          class="cursor-pointer text-xs rounded px-1.5 py-0.5 transition hover:brightness-110"
          @click.stop="toggleTag(tag)"
        >{{ tag }}</button>
      </div>
    </div>
  </div>
</template>
