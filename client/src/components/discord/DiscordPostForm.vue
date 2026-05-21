<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import * as discordApi from '../../api/discord'
import Toast from '../ui/Toast.vue'
import { buildGalleryItemPath } from '../../utils/itemCardNavigation.js'

const props = defineProps({
  track: Object,
  collection: { type: String, default: 'track' },
})
const router = useRouter()

const MAX_TAGS = 5

// form fields
const title = ref(`${props.track.artist ? props.track.artist + ' - ' : ''}${props.track.name || ''}`)
const url = ref(props.track.url || '')
const thumbnail = ref(props.track.thumbnail || '')
const lyrics = ref(props.track.lyrics || '')
const lyricsSource = ref(props.track.lyrics_source || '')

const channel = ref(props.track.discordChannelId || '')
const channels = ref([])

// tag state
const channelTags = ref([])       // all tags from selected channel
const channelTagsAvailable = ref([]) // channel tags not yet in postTags
const channelTagsLoaded = ref(false)
const objectTags = ref([...(props.track.tags || [])].map(label => ({ label, id: null })))
const postTags = ref([])

const submitting = ref(false)
const error = ref(null)
const toast = ref({ visible: false, message: '', type: 'success' })

const isAlbum = computed(() => (props.track.type || '').toLowerCase().includes('album'))
const canSubmit = computed(() => channel.value !== '' && !submitting.value)
const trackerClass = computed(() => {
  if (postTags.value.length >= MAX_TAGS) return 'text-red-400'
  if (postTags.value.length >= MAX_TAGS - 1) return 'text-yellow-400'
  return 'text-gray-400'
})

const inputClass = 'w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-white/20'
const textareaClass = 'w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-white/20 resize-y'

function tagKey(label) { return (label || '').trim().toLowerCase() }

function isInPostTags(label) {
  return postTags.value.some(t => tagKey(t.label) === tagKey(label))
}

function isChannelTag(label) {
  return channelTags.value.some(t => tagKey(t.label) === tagKey(label))
}

function addPostTag(entry) {
  if (isInPostTags(entry.label)) return
  if (postTags.value.length >= MAX_TAGS) {
    toast.value = { visible: true, message: 'Only 5 tags to the post is acceptable', type: 'error' }
    return
  }
  postTags.value.push({ label: entry.label, id: entry.id || null })
  channelTagsAvailable.value = channelTagsAvailable.value.filter(t => tagKey(t.label) !== tagKey(entry.label))
}

function removePostTag(entry) {
  postTags.value = postTags.value.filter(t => tagKey(t.label) !== tagKey(entry.label))
  // return to channel tags if it was a channel tag
  const original = channelTags.value.find(t => tagKey(t.label) === tagKey(entry.label))
  if (original && !channelTagsAvailable.value.some(t => tagKey(t.label) === tagKey(entry.label))) {
    channelTagsAvailable.value.push(original)
  }
}

async function loadChannelTags(channelId) {
  channelTags.value = []
  channelTagsAvailable.value = []
  channelTagsLoaded.value = false
  if (!channelId) return
  try {
    const { data } = await discordApi.getChannelTags(channelId)
    const tags = (data.tags || []).map((t, i) => ({
      label: typeof t === 'string' ? t : (t.name || t.id || ''),
      id: t.id ? String(t.id) : null,
      order: i,
    })).filter(t => t.label)
    channelTags.value = tags
    channelTagsAvailable.value = tags.filter(t => !isInPostTags(t.label))
    channelTagsLoaded.value = true
  } catch {
    channelTagsLoaded.value = false
  }
}

async function loadThreadTags(threadId, channelId) {
  if (!threadId) return
  try {
    const { data } = await discordApi.getThreadTags(threadId, channelId)
    ;(data.tags || []).forEach(t => {
      const label = typeof t === 'string' ? t : (t.name || t.label || t.id || '')
      const id = t.id ? String(t.id) : null
      if (label && !isInPostTags(label)) {
        postTags.value.push({ label, id })
      }
    })
  } catch { /* optional */ }
}

watch(channel, (id) => loadChannelTags(id))

onMounted(async () => {
  try {
    const { data } = await discordApi.getChannels()
    channels.value = data
  } catch { /* Discord may not be configured */ }

  if (channel.value) {
    await loadChannelTags(channel.value)
  }

  if (props.track.discordThreadId) {
    await loadThreadTags(props.track.discordThreadId, props.track.discordChannelId)
  }
})

async function submit() {
  if (postTags.value.length > MAX_TAGS) {
    toast.value = { visible: true, message: 'Only 5 tags to the post is acceptable', type: 'error' }
    return
  }
  submitting.value = true
  error.value = null
  try {
    await discordApi.postMessage(props.track._id, {
      collection: props.collection,
      channel: channel.value,
      title: title.value,
      url: url.value,
      thumbnail: thumbnail.value,
      lyrics: lyrics.value,
      lyrics_source: lyricsSource.value,
      tags: postTags.value.map(t => t.id || t.label),
    })
    router.back()
  } catch (e) {
    error.value = e?.response?.data?.error ?? 'Failed to post'
    submitting.value = false
  }
}
</script>

<template>
  <div class="max-w-xl mx-auto p-6 space-y-5">

    <!-- Thumbnail preview -->
    <img v-if="thumbnail" :src="thumbnail" class="w-full rounded-lg object-cover max-h-64" />

    <!-- Type + published badge -->
    <div class="flex items-center gap-3">
      <span class="text-xs text-gray-500 uppercase tracking-wide">{{ track.type }}</span>
      <span v-if="track.published || track.discordThreadId" class="text-xs bg-green-700/60 text-green-300 rounded px-2 py-0.5">Published</span>
    </div>

    <!-- Channel -->
    <div>
      <label class="block text-xs text-gray-400 mb-1">Forum Channel</label>
      <select v-if="channels.length" v-model="channel" :class="inputClass">
        <option value="">Select a forum channel…</option>
        <option v-for="ch in channels" :key="ch.id" :value="ch.id">{{ ch.name }}</option>
      </select>
      <input v-else v-model="channel" placeholder="Channel ID..." :class="inputClass" />
    </div>

    <!-- Channel Tags -->
    <div>
      <p class="text-xs text-gray-400 mb-2">Channel Tags</p>
      <div v-if="!channel" class="text-xs text-gray-500">Select a forum channel to view tags.</div>
      <div v-else-if="!channelTagsLoaded" class="text-xs text-gray-500">Loading channel tags…</div>
      <div v-else-if="!channelTagsAvailable.length" class="text-xs text-gray-500">
        {{ channelTags.length ? 'All available channel tags already selected.' : 'No tags available for this channel.' }}
      </div>
      <div v-else class="flex flex-wrap gap-1.5">
        <button
          v-for="tag in channelTagsAvailable" :key="tag.label"
          @click="addPostTag(tag)"
          class="px-2.5 py-1 rounded text-xs bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,26%)] text-gray-200 transition"
        >{{ tag.label }}</button>
      </div>
    </div>

    <!-- Object Tags -->
    <div>
      <p class="text-xs text-gray-400 mb-2">Object Tags</p>
      <div v-if="!objectTags.length" class="text-xs text-gray-500">No tags assigned to this item.</div>
      <div v-else class="flex flex-wrap gap-1.5">
        <button
          v-for="tag in objectTags" :key="tag.label"
          @click="addPostTag(tag)"
          :disabled="isInPostTags(tag.label)"
          class="px-2.5 py-1 rounded text-xs transition"
          :class="isInPostTags(tag.label)
            ? 'bg-[hsl(0,0%,14%)] text-gray-600 cursor-default'
            : 'bg-[hsl(0,0%,20%)] hover:bg-[hsl(0,0%,28%)] text-gray-300'"
        >{{ tag.label }}</button>
      </div>
    </div>

    <!-- Post Tags -->
    <div>
      <div class="flex items-center justify-between mb-2">
        <p class="text-xs text-gray-400">Post Tags</p>
        <span :class="['text-xs font-medium', trackerClass]">{{ postTags.length }}/{{ MAX_TAGS }}</span>
      </div>
      <div v-if="!postTags.length" class="text-xs text-gray-500">No tags assigned to this thread.</div>
      <div v-else class="flex flex-wrap gap-1.5">
        <button
          v-for="tag in postTags" :key="tag.label"
          @click="removePostTag(tag)"
          :class="[
            'px-2.5 py-1 rounded text-xs transition',
            channelTagsLoaded && isChannelTag(tag.label)
              ? 'bg-blue-700/60 text-blue-200 hover:bg-blue-700/80'
              : 'bg-yellow-700/40 text-yellow-200 hover:bg-yellow-700/60'
          ]"
        >{{ tag.label }} ×</button>
      </div>
      <p v-if="channelTagsLoaded" class="mt-1 text-xs text-gray-600">Blue = exists in channel · Yellow = will be created</p>
    </div>

    <!-- Title -->
    <div>
      <label class="block text-xs text-gray-400 mb-1">Title</label>
      <input v-model="title" :class="inputClass" placeholder="Forum thread title" />
    </div>

    <!-- URL -->
    <div>
      <label class="block text-xs text-gray-400 mb-1">URL</label>
      <input v-model="url" :class="inputClass" placeholder="https://..." />
    </div>

    <!-- Thumbnail URL -->
    <div>
      <label class="block text-xs text-gray-400 mb-1">Thumbnail</label>
      <input v-model="thumbnail" :class="inputClass" placeholder="https://..." />
    </div>

    <!-- Lyrics (tracks only) -->
    <template v-if="!isAlbum">
      <div>
        <label class="block text-xs text-gray-400 mb-1">Lyrics</label>
        <textarea v-model="lyrics" :class="textareaClass" rows="6" placeholder="Track lyrics" />
      </div>
      <div>
        <label class="block text-xs text-gray-400 mb-1">Lyrics Source</label>
        <input v-model="lyricsSource" :class="inputClass" placeholder="e.g. https://lyrics.example.com" />
      </div>
    </template>

    <p v-if="error" class="text-sm text-red-400">{{ error }}</p>

    <!-- Actions -->
    <div class="flex gap-3">
      <button @click="$router.back()" class="flex-1 py-2 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] text-sm">Cancel</button>
      <button
        @click="$router.push(buildGalleryItemPath(track._id, true, { collection: props.collection }))"
        class="py-2 px-4 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] text-sm"
      >Edit</button>
      <button
        @click="submit"
        :disabled="!canSubmit"
        class="flex-1 py-2 rounded bg-blue-600 hover:bg-blue-500 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >{{ submitting ? 'Posting...' : 'Publish' }}</button>
    </div>

  </div>

  <Toast :message="toast.message" :type="toast.type" :visible="toast.visible" @hide="toast.visible = false" />
</template>
