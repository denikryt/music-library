<script setup>
import { ref, computed, watch } from 'vue'
import ItemPreviewStrip from '../items/ItemPreviewStrip.vue'
import TagManager from '../tags/TagManager.vue'
import { tagColor } from '../../utils/tagColor.js'
import { buildDiscordPostPath } from '../../utils/itemCardNavigation.js'

const props = defineProps({
  track: Object,
  allTags: { type: Array, default: () => [] },
  albumTags: { type: Array, default: () => [] },
  saving: Boolean,
  itemId: String,
  collection: { type: String, default: 'track' },
  readOnly: { type: Boolean, default: false },
})
const emit = defineEmits(['save', 'cancel', 'delete', 'approve-track', 'approve-album'])

const form = ref({ ...props.track })
watch(() => props.track, (t) => { form.value = { ...t } })

const isAlbum = computed(() => (form.value.type || '').toLowerCase().includes('album'))
const visibleTags = computed(() => Array.isArray(form.value.tags) ? form.value.tags : [])
const isReview = computed(() => props.collection === 'review')
const postPath = computed(() => buildDiscordPostPath(props.itemId, { collection: props.collection }))

const inputClass = 'w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-white/20'
const textareaClass = 'w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-white/20 resize-y'
</script>

<template>
  <div class="space-y-6">
    <ItemPreviewStrip :item="form" />

    <div class="space-y-4">
      <!-- Name -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Name</label>
        <input v-model="form.name" :readonly="props.readOnly" :class="inputClass" />
      </div>

      <!-- Artist -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Artist</label>
        <input v-model="form.artist" :readonly="props.readOnly" :class="inputClass" />
      </div>

      <!-- URL -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">URL</label>
        <input v-model="form.url" :readonly="props.readOnly" :class="inputClass" />
      </div>

      <!-- Thumbnail URL -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Thumbnail</label>
        <input v-model="form.thumbnail" :readonly="props.readOnly" :class="inputClass" />
      </div>

      <!-- Album Name -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Album name</label>
        <input v-model="form.album_name" :readonly="props.readOnly" :class="inputClass" />
      </div>

      <!-- Album URL -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Album URL</label>
        <input v-model="form.album_url" :readonly="props.readOnly" :class="inputClass" />
      </div>

      <!-- Tags -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Tags</label>
        <TagManager
          v-if="!props.readOnly"
          v-model="form.tags"
          :all-tags="allTags"
          :album-tags="albumTags"
        />
        <div v-else-if="visibleTags.length" class="flex flex-wrap gap-2">
          <span
            v-for="tag in visibleTags"
            :key="tag"
            :style="tagColor(tag)"
            class="rounded px-2 py-0.5 text-sm"
          >
            {{ tag }}
          </span>
        </div>
        <p v-else class="text-sm text-gray-500">No tags assigned.</p>
      </div>

      <!-- Notes -->
      <div>
        <label class="block text-xs text-gray-400 mb-1">Notes</label>
        <textarea
          v-model="form.notes"
          :readonly="props.readOnly"
          :class="textareaClass"
          rows="4"
          placeholder="Add any notes or context..."
        />
      </div>

      <!-- Lyrics (tracks only) -->
      <template v-if="!isAlbum">
        <div>
          <label class="block text-xs text-gray-400 mb-1">Lyrics</label>
          <textarea
            v-model="form.lyrics"
            :readonly="props.readOnly"
            :class="textareaClass"
            rows="6"
            placeholder="Enter lyrics here..."
          />
        </div>
        <div>
          <label class="block text-xs text-gray-400 mb-1">Lyrics Source</label>
          <input
            v-model="form.lyrics_source"
            :readonly="props.readOnly"
            :class="inputClass"
            placeholder="e.g. https://lyrics.example.com"
          />
        </div>
      </template>

      <!-- Actions -->
      <div v-if="!props.readOnly" class="flex gap-3 pt-2">
        <button
          @click="$emit('cancel')"
          :disabled="saving"
          class="flex-1 py-2 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] text-sm disabled:opacity-50"
        >Cancel</button>
        <button
          v-if="itemId && !isReview"
          @click="$emit('delete')"
          :disabled="saving"
          class="py-2 px-4 rounded bg-red-700/70 hover:bg-red-600 text-sm disabled:opacity-50"
        >Delete</button>
        <button
          v-if="itemId && !isReview && postPath"
          @click="$router.push(postPath)"
          :disabled="saving"
          class="py-2 px-4 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] text-sm disabled:opacity-50"
        >Post</button>
        <button
          v-if="isReview"
          @click="$emit('approve-track', form)"
          :disabled="saving"
          class="py-2 px-4 rounded bg-emerald-700/70 hover:bg-emerald-600 text-sm disabled:opacity-50"
        >Approve as Track</button>
        <button
          v-if="isReview"
          @click="$emit('approve-album', form)"
          :disabled="saving"
          class="py-2 px-4 rounded bg-amber-700/70 hover:bg-amber-600 text-sm disabled:opacity-50"
        >Approve as Album</button>
        <button
          @click="$emit('save', form)"
          :disabled="saving"
          class="flex-1 py-2 rounded bg-blue-600 hover:bg-blue-500 text-sm disabled:opacity-50"
        >{{ saving ? 'Saving...' : 'Save' }}</button>
      </div>
    </div>
  </div>
</template>
