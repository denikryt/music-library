<script setup>
import { ref, computed, watch } from 'vue'
import TagManager from '../tags/TagManager.vue'
import { buildSpotifyEmbedUrl } from '../../utils/spotify.js'

const props = defineProps({
  track: Object,
  allTags: { type: Array, default: () => [] },
  albumTags: { type: Array, default: () => [] },
  saving: Boolean,
  itemId: String,
})
const emit = defineEmits(['save', 'cancel', 'delete'])

const form = ref({ ...props.track })
watch(() => props.track, (t) => { form.value = { ...t } })

const isAlbum = computed(() => (form.value.type || '').toLowerCase().includes('album'))
const spotifyEmbedUrl = computed(() => buildSpotifyEmbedUrl(form.value.url))
const hasPreviewPanel = computed(() => Boolean(form.value.thumbnail || spotifyEmbedUrl.value))

const inputClass = 'w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-white/20'
const textareaClass = 'w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-white/20 resize-y'
</script>

<template>
  <div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
    <div class="space-y-4">
      <!-- Name -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Name</label>
        <input v-model="form.name" :class="inputClass" />
      </div>

      <!-- Artist -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Artist</label>
        <input v-model="form.artist" :class="inputClass" />
      </div>

      <!-- URL -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">URL</label>
        <input v-model="form.url" :class="inputClass" />
      </div>

      <!-- Thumbnail URL -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Thumbnail</label>
        <input v-model="form.thumbnail" :class="inputClass" />
      </div>

      <!-- Album Name -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Album name</label>
        <input v-model="form.album_name" :class="inputClass" />
      </div>

      <!-- Album URL -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Album URL</label>
        <input v-model="form.album_url" :class="inputClass" />
      </div>

      <!-- Tags -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Tags</label>
        <TagManager v-model="form.tags" :all-tags="allTags" :album-tags="albumTags" />
      </div>

      <!-- Notes -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Notes</label>
        <textarea v-model="form.notes" :class="textareaClass" rows="4" placeholder="Add any notes or context..." />
      </div>

      <!-- Lyrics (tracks only) -->
      <template v-if="!isAlbum">
        <div>
          <label class="block text-xs text-gray-400 mb-1">Lyrics</label>
          <textarea v-model="form.lyrics" :class="textareaClass" rows="6" placeholder="Enter lyrics here..." />
        </div>
        <div>
          <label class="block text-xs text-gray-400 mb-1">Lyrics Source</label>
          <input v-model="form.lyrics_source" :class="inputClass" placeholder="e.g. https://lyrics.example.com" />
        </div>
      </template>

      <!-- Actions -->
      <div class="flex gap-3 pt-2">
        <button
          @click="$emit('cancel')"
          :disabled="saving"
          class="flex-1 py-2 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] text-sm disabled:opacity-50"
        >Cancel</button>
        <button
          v-if="itemId"
          @click="$emit('delete')"
          :disabled="saving"
          class="py-2 px-4 rounded bg-red-700/70 hover:bg-red-600 text-sm disabled:opacity-50"
        >Delete</button>
        <button
          v-if="itemId"
          @click="$router.push(`/post/${itemId}`)"
          :disabled="saving"
          class="py-2 px-4 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] text-sm disabled:opacity-50"
        >Post</button>
        <button
          @click="$emit('save', form)"
          :disabled="saving"
          class="flex-1 py-2 rounded bg-blue-600 hover:bg-blue-500 text-sm disabled:opacity-50"
        >{{ saving ? 'Saving...' : 'Save' }}</button>
      </div>
    </div>

    <!-- Preview column stays separate on desktop so the editor can work while
         keeping the artwork and player visible. -->
    <aside v-if="hasPreviewPanel" class="lg:sticky lg:top-24 lg:self-start">
      <div class="space-y-4 rounded-2xl border border-white/10 bg-[hsl(0,0%,10%)] p-4">
        <div v-if="form.thumbnail" class="overflow-hidden rounded-xl bg-[hsl(0,0%,14%)]">
          <img :src="form.thumbnail" class="aspect-square w-full object-cover" />
        </div>

        <div v-if="spotifyEmbedUrl" class="overflow-hidden rounded-xl">
          <iframe
            :src="spotifyEmbedUrl"
            width="100%"
            height="352"
            frameborder="0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            class="block w-full rounded-xl"
          />
        </div>
      </div>
    </aside>
  </div>
</template>
