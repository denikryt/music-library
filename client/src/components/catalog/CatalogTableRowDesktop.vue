<script setup>
/**
 * Render one desktop table row for any catalog collection.
 *
 * Desktop rows keep the full table column contract: tags remain interactive,
 * album/published metadata stays visible, and admin users keep explicit row
 * actions for detail, publish, and delete flows.
 */
import { computed, ref } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useAuthStore } from '../../stores/auth'
import { useRouter } from 'vue-router'
import CollectionTagChips from '../tags/CollectionTagChips.vue'
import { buildDiscordPostPath, buildGalleryItemPath } from '../../utils/itemCardNavigation.js'
import ConfirmDialog from '../ui/ConfirmDialog.vue'

const props = defineProps({
  track: {
    type: Object,
    required: true,
  },
  showAlbum: {
    type: Boolean,
    required: true,
  },
  collection: {
    type: String,
    required: true,
  },
})

const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const authStore = useAuthStore()
const router = useRouter()
const confirmVisible = ref(false)

const isPublished = props.track.published || props.track.discordThreadId || props.track.discordThreadUrl
const normalizedType = String(props.track?.type || '').toLowerCase()

/**
 * Normalize tags before rendering the shared chip component.
 *
 * Imported and review documents still share the same runtime tag contract, but
 * the row stays defensive when the field is missing.
 */
const rowTags = computed(() => Array.isArray(props.track?.tags) ? props.track.tags : [])

/**
 * Detect album-like rows so review entries can keep the same metadata contract
 * as explicit album collection rows when they render inside the shared table.
 */
const isAlbumLike = computed(() => props.collection === 'album' || normalizedType.includes('album'))

/**
 * Route the row into the collection-aware detail screen.
 */
function openDetail() {
  router.push(buildGalleryItemPath(props.track._id, authStore.authenticated, {
    collection: props.collection,
  }))
}

/**
 * Route the publish action into the explicit collection-aware Discord form.
 */
function openPublishForm() {
  const path = buildDiscordPostPath(props.track._id, { collection: props.collection })
  if (path) {
    router.push(path)
  }
}

/**
 * Delete the current item through the owning collection store.
 *
 * Albums and tracks still use separate stores, so the desktop action column
 * preserves that boundary instead of routing through one generic write path.
 */
async function doDelete() {
  confirmVisible.value = false
  if (props.collection === 'album') {
    await albumsStore.deleteAlbum(props.track._id)
    return
  }

  await tracksStore.deleteTrack(props.track._id)
}
</script>

<template>
  <tr class="border-b border-white/5 transition hover:bg-white/5">
    <td class="w-14 px-4 py-2">
      <a v-if="track.url" :href="track.url" target="_blank" rel="noopener noreferrer">
        <div v-if="track.thumbnail" class="aspect-square w-10 overflow-hidden rounded bg-[hsl(0,0%,18%)]">
          <img :src="track.thumbnail" class="block h-full w-full object-cover transition hover:opacity-80" />
        </div>
        <div v-else class="aspect-square w-10 rounded bg-[hsl(0,0%,18%)]" />
      </a>
      <template v-else>
        <div v-if="track.thumbnail" class="aspect-square w-10 overflow-hidden rounded bg-[hsl(0,0%,18%)]">
          <img :src="track.thumbnail" class="block h-full w-full object-cover" />
        </div>
        <div v-else class="aspect-square w-10 rounded bg-[hsl(0,0%,18%)]" />
      </template>
    </td>

    <td class="max-w-[200px] truncate px-4 py-2 text-sm">{{ track.name }}</td>

    <td class="px-4 py-2">
      <CollectionTagChips
        :tags="rowTags"
        :collection="collection"
        container-class="flex flex-wrap gap-1"
        chip-class="cursor-pointer text-xs rounded px-1.5 py-0.5 transition hover:brightness-110"
        empty-label="—"
      />
    </td>

    <td class="px-4 py-2 text-sm text-gray-400">{{ track.artist }}</td>

    <td v-if="showAlbum" class="max-w-[140px] truncate px-4 py-2 text-sm text-gray-500">
      {{ isAlbumLike ? '—' : (track.album_name || '—') }}
    </td>

    <td class="px-4 py-2">
      <span v-if="isPublished" class="rounded bg-green-800/50 px-2 py-0.5 text-xs text-green-300">Published</span>
      <span v-else class="text-xs text-gray-600">—</span>
    </td>

    <td v-if="authStore.authenticated" class="whitespace-nowrap px-4 py-2 text-right">
      <button class="mr-2 text-sm text-blue-400 hover:text-blue-300" @click="openDetail">
        {{ props.collection === 'review' ? 'Review' : 'Edit' }}
      </button>
      <button
        v-if="props.collection !== 'review'"
        class="mr-2 text-sm text-purple-400 hover:text-purple-300"
        @click="openPublishForm"
      >Publish</button>
      <button
        v-if="props.collection !== 'review'"
        class="text-sm text-red-400 hover:text-red-300"
        @click="confirmVisible = true"
      >Delete</button>
    </td>
  </tr>

  <ConfirmDialog
    v-if="props.collection !== 'review'"
    :visible="confirmVisible"
    message="Delete this item? This cannot be undone."
    @confirm="doDelete"
    @cancel="confirmVisible = false"
  />
</template>
