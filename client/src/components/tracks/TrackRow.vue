<script setup>
import { computed, ref } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useAuthStore } from '../../stores/auth'
import { useRouter } from 'vue-router'
import CollectionTagChips from '../tags/CollectionTagChips.vue'
import { buildDiscordPostPath, buildGalleryItemPath } from '../../utils/itemCardNavigation.js'
import ConfirmDialog from '../ui/ConfirmDialog.vue'

const props = defineProps({
  track: Object,
  showAlbum: Boolean,
  collection: { type: String, default: 'track' },
})
const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const authStore = useAuthStore()
const router = useRouter()
const confirmVisible = ref(false)

const isPublished = props.track.published || props.track.discordThreadId || props.track.discordThreadUrl
const normalizedType = String(props.track?.type || '').toLowerCase()

/**
 * Normalize the row tag source before handing it to the shared chip renderer.
 *
 * Album and track documents share the same `tags` contract, but defensive
 * normalization keeps rows stable when an imported document omits the field.
 */
const rowTags = computed(() => Array.isArray(props.track?.tags) ? props.track.tags : [])

/**
 * Detect whether the current row should use album-style secondary text.
 *
 * Review rows can carry either track or album payloads, so the layout must
 * infer the compact phone presentation from both collection and item type.
 */
const isAlbumLike = computed(() => props.collection === 'album' || normalizedType.includes('album'))

/**
 * Build the mobile subtitle for the phone-specific compact list layout.
 *
 * Phone rows stay intentionally compact across every collection: both tracks
 * and albums collapse to artist-only secondary text so row height and rhythm
 * remain consistent on narrow screens.
 */
const mobileSubtitle = computed(() => {
  return props.track.artist || '—'
})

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

</script>

<template>
  <tr class="border-b border-white/5 transition hover:bg-white/5">
    <td :colspan="authStore.authenticated ? 7 : 6" class="p-0 md:hidden">
      <button
        type="button"
        class="flex h-16 w-full max-w-full items-center gap-3 overflow-hidden px-4 text-left transition hover:bg-white/5"
        @click="openDetail"
      >
        <div v-if="track.thumbnail" class="h-10 w-10 shrink-0 overflow-hidden rounded bg-[hsl(0,0%,18%)]">
          <img :src="track.thumbnail" class="block h-full w-full object-cover" />
        </div>
        <div v-else class="h-10 w-10 shrink-0 rounded bg-[hsl(0,0%,18%)]" />

        <div class="min-w-0 flex-1 overflow-hidden">
          <!-- Keep phone rows width-stable by fading text with a mask instead
               of drawing a visible overlay block over the row background. -->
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
    </td>

    <!-- Thumbnail -->
    <td class="hidden w-14 px-4 py-2 md:table-cell">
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
    <td class="hidden max-w-[200px] truncate px-4 py-2 text-sm md:table-cell">{{ track.name }}</td>

    <!-- Tags -->
    <td class="hidden px-4 py-2 md:table-cell">
      <CollectionTagChips
        :tags="rowTags"
        :collection="collection"
        container-class="flex flex-wrap gap-1"
        chip-class="cursor-pointer text-xs rounded px-1.5 py-0.5 transition hover:brightness-110"
        empty-label="—"
      />
    </td>

    <!-- Artist -->
    <td class="hidden px-4 py-2 text-sm text-gray-400 md:table-cell">{{ track.artist }}</td>

    <!-- Album -->
    <td v-if="showAlbum" class="hidden max-w-[140px] truncate px-4 py-2 text-sm text-gray-500 md:table-cell">
      {{ track.album_name || '—' }}
    </td>

    <!-- Published -->
    <td class="hidden px-4 py-2 md:table-cell">
      <span v-if="isPublished" class="text-xs bg-green-800/50 text-green-300 rounded px-2 py-0.5">Published</span>
      <span v-else class="text-gray-600 text-xs">—</span>
    </td>

    <!-- Actions -->
    <td v-if="authStore.authenticated" class="hidden whitespace-nowrap px-4 py-2 text-right md:table-cell">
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
