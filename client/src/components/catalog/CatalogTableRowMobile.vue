<script setup>
/**
 * Render one compact phone row for any catalog collection.
 *
 * Phone rows intentionally ignore the desktop column model. They keep only
 * thumbnail, primary title, and artist subtitle so the list stays dense and
 * stable across tracks, albums, and review.
 */
import { computed } from 'vue'
import { useAuthStore } from '../../stores/auth'
import { useRouter } from 'vue-router'
import { buildGalleryItemPath } from '../../utils/itemCardNavigation.js'

const props = defineProps({
  track: {
    type: Object,
    required: true,
  },
  collection: {
    type: String,
    required: true,
  },
})

const authStore = useAuthStore()
const router = useRouter()

/**
 * Build the compact phone subtitle.
 *
 * Mobile rows always collapse to artist-only secondary text so every item
 * keeps the same vertical rhythm regardless of collection type.
 */
const mobileSubtitle = computed(() => {
  return props.track.artist || '—'
})

/**
 * Route the compact phone row into the collection-aware detail screen.
 */
function openDetail() {
  router.push(buildGalleryItemPath(props.track._id, authStore.authenticated, {
    collection: props.collection,
  }))
}
</script>

<template>
  <button
    type="button"
    class="flex h-14 w-full max-w-full items-center gap-2 overflow-hidden border-b border-white/5 px-4 text-left transition hover:bg-white/5"
    @click="openDetail"
  >
    <div v-if="track.thumbnail" class="h-11 w-11 shrink-0 overflow-hidden rounded bg-[hsl(0,0%,18%)]">
      <img :src="track.thumbnail" class="block h-full w-full object-cover" />
    </div>
    <div v-else class="h-11 w-11 shrink-0 rounded bg-[hsl(0,0%,18%)]" />

    <div class="min-w-0 flex-1 overflow-hidden">
      <!-- Fade the tail of long text instead of letting it widen the row or
           introducing a visible overlay block on the background. -->
      <p
        class="truncate pr-4 text-sm font-medium leading-tight text-white"
        style="-webkit-mask-image: linear-gradient(to right, black 0%, black calc(100% - 16px), transparent 100%); mask-image: linear-gradient(to right, black 0%, black calc(100% - 16px), transparent 100%);"
      >
        {{ track.name }}
      </p>
      <p
        class="truncate pr-4 text-sm leading-tight text-gray-400"
        style="-webkit-mask-image: linear-gradient(to right, black 0%, black calc(100% - 16px), transparent 100%); mask-image: linear-gradient(to right, black 0%, black calc(100% - 16px), transparent 100%);"
      >
        {{ mobileSubtitle }}
      </p>
    </div>
  </button>
</template>
