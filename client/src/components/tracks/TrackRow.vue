<script setup>
import { computed, ref } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useAuthStore } from '../../stores/auth'
import { useRouter } from 'vue-router'
import TagChipList from '../tags/TagChipList.vue'
import { buildDiscordPostPath, buildGalleryItemPath } from '../../utils/itemCardNavigation.js'
import ConfirmDialog from '../ui/ConfirmDialog.vue'

const props = defineProps({
  track: Object,
  showAlbum: Boolean,
  collection: { type: String, default: 'track' },
  selectedTags: { type: Array, default: () => [] },
  toggleTagHandler: { type: Function, default: null },
})
const emit = defineEmits(['toggle-tag'])

const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const authStore = useAuthStore()
const router = useRouter()
const confirmVisible = ref(false)

const isPublished = props.track.published || props.track.discordThreadId || props.track.discordThreadUrl

/**
 * Normalize the row tag source before handing it to the shared chip renderer.
 *
 * Album and track documents share the same `tags` contract, but defensive
 * normalization keeps rows stable when an imported document omits the field.
 */
const rowTags = computed(() => Array.isArray(props.track?.tags) ? props.track.tags : [])

/**
 * Forward row chip clicks through an explicit callback and the legacy event.
 *
 * The callback is the primary runtime path used by table rows. It avoids any
 * ambiguity around component event forwarding inside table fragments while the
 * emitted event keeps the row usable by tests or future parent components.
 */
function handleToggleTag(tag) {
  if (props.toggleTagHandler) {
    props.toggleTagHandler(tag)
    return
  }

  emit('toggle-tag', tag)
}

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
      <TagChipList
        :tags="rowTags"
        :selected-tags="selectedTags"
        container-class="flex flex-wrap gap-1"
        chip-class="cursor-pointer text-xs rounded px-1.5 py-0.5 transition hover:brightness-110"
        empty-label="—"
        @toggle-tag="handleToggleTag"
      />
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
