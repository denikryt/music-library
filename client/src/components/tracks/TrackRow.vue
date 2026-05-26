<script setup>
import { computed, ref } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useAuthStore } from '../../stores/auth'
import { useRouter } from 'vue-router'
import { galleryTagStyle, isGalleryTagSelected } from '../../utils/galleryTagFilter.js'
import { buildDiscordPostPath, buildGalleryItemPath } from '../../utils/itemCardNavigation.js'
import ConfirmDialog from '../ui/ConfirmDialog.vue'

const props = defineProps({
  track: Object,
  showAlbum: Boolean,
  collection: { type: String, default: 'track' },
  selectedTags: { type: Array, default: () => [] },
})
const emit = defineEmits(['toggle-tag'])

const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const authStore = useAuthStore()
const router = useRouter()
const confirmVisible = ref(false)

const isPublished = props.track.published || props.track.discordThreadId || props.track.discordThreadUrl

async function doDelete() {
  confirmVisible.value = false
  if (props.collection === 'album') {
    await albumsStore.deleteAlbum(props.track._id)
    return
  }

  await tracksStore.deleteTrack(props.track._id)
}

/**
 * Route one row action into the collection-aware detail screen.
 */
function openDetail() {
  router.push(buildGalleryItemPath(props.track._id, authStore.authenticated, {
    collection: props.collection,
  }))
}

/**
 * Route one publish action into the explicit collection-aware Discord screen.
 */
function openPublishForm() {
  const path = buildDiscordPostPath(props.track._id, { collection: props.collection })
  if (path) {
    router.push(path)
  }
}

/**
 * Emit the same tag-toggle action that gallery cards use.
 *
 * The row component does not mutate stores directly because the parent view
 * owns the active collection and must route the click through that registry.
 */
function emitToggleTag(tag) {
  emit('toggle-tag', tag)
}

/**
 * Compute chip styles from reactive selectedTags just like gallery cards do.
 *
 * Keeping a computed map avoids relying on a per-render method call and makes
 * the row update contract match TrackCard and AlbumCard exactly.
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
</script>

<template>
  <tr class="border-b border-white/5 hover:bg-white/5 transition">
    <!-- Thumbnail -->
    <td class="px-4 py-2 w-14">
      <a v-if="track.url" :href="track.url" target="_blank" rel="noopener noreferrer">
        <div v-if="track.thumbnail" class="w-10 aspect-square overflow-hidden rounded bg-[hsl(0,0%,18%)]">
          <img :src="track.thumbnail" class="block h-full w-full object-cover hover:opacity-80 transition" />
        </div>
        <div v-else class="w-10 aspect-square rounded bg-[hsl(0,0%,18%)]" />
      </a>
      <template v-else>
        <div v-if="track.thumbnail" class="w-10 aspect-square overflow-hidden rounded bg-[hsl(0,0%,18%)]">
          <img :src="track.thumbnail" class="block h-full w-full object-cover" />
        </div>
        <div v-else class="w-10 aspect-square rounded bg-[hsl(0,0%,18%)]" />
      </template>
    </td>

    <!-- Name -->
    <td class="px-4 py-2 text-sm max-w-[200px] truncate">{{ track.name }}</td>

    <!-- Tags -->
    <td class="px-4 py-2">
      <div class="flex flex-wrap gap-1">
        <button
          v-for="tag in track.tags" :key="tag"
          type="button"
          @click.stop="emitToggleTag(tag)"
          :style="tagStyles.get(tag)"
          class="cursor-pointer text-xs rounded px-1.5 py-0.5 transition hover:brightness-110"
        >{{ tag }}</button>
        <span v-if="!track.tags?.length" class="text-gray-600 text-xs">—</span>
      </div>
    </td>

    <!-- Artist -->
    <td class="px-4 py-2 text-sm text-gray-400">{{ track.artist }}</td>

    <!-- Album -->
    <td v-if="showAlbum" class="px-4 py-2 text-sm text-gray-500 max-w-[140px] truncate">
      {{ track.album_name || '—' }}
    </td>

    <!-- Published -->
    <td class="px-4 py-2">
      <span v-if="isPublished" class="text-xs bg-green-800/50 text-green-300 rounded px-2 py-0.5">Published</span>
      <span v-else class="text-gray-600 text-xs">—</span>
    </td>

    <!-- Actions -->
    <td v-if="authStore.authenticated" class="px-4 py-2 text-right whitespace-nowrap">
      <button @click="openDetail" class="text-sm mr-2 text-blue-400 hover:text-blue-300">
        {{ props.collection === 'review' ? 'Review' : 'Edit' }}
      </button>
      <button
        v-if="props.collection !== 'review'"
        @click="openPublishForm"
        class="text-sm mr-2 text-purple-400 hover:text-purple-300"
      >Publish</button>
      <button
        v-if="props.collection !== 'review'"
        @click="confirmVisible = true"
        class="text-sm text-red-400 hover:text-red-300"
      >Delete</button>
    </td>
  </tr>

  <ConfirmDialog
    v-if="props.collection !== 'review'"
    message="Delete this item? This cannot be undone."
    :visible="confirmVisible"
    @confirm="doDelete"
    @cancel="confirmVisible = false"
  />
</template>
