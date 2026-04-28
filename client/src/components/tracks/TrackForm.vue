<script setup>
import { ref, watch } from 'vue'
import TagManager from '../tags/TagManager.vue'

const props = defineProps({ track: Object, allTags: Array, albumTags: Array, saving: Boolean })
const emit = defineEmits(['save', 'cancel'])

const form = ref({ ...props.track })

watch(() => props.track, (t) => { form.value = { ...t } })

function save() {
  emit('save', form.value)
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <label class="block text-xs text-gray-400 mb-1">Title</label>
      <input v-model="form.name" class="w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm" />
    </div>
    <div>
      <label class="block text-xs text-gray-400 mb-1">Artist</label>
      <input v-model="form.artist" class="w-full bg-[hsl(0,0%,15%)] rounded px-3 py-2 text-sm" />
    </div>
    <div>
      <label class="block text-xs text-gray-400 mb-1">Tags</label>
      <TagManager
        v-model="form.tags"
        :all-tags="allTags"
        :album-tags="albumTags"
      />
    </div>
    <div class="flex gap-3">
      <button @click="$emit('cancel')" :disabled="saving" class="flex-1 py-2 rounded bg-[hsl(0,0%,18%)] disabled:opacity-50">Cancel</button>
      <button @click="save" :disabled="saving" class="flex-1 py-2 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50">
        {{ saving ? 'Saving...' : 'Save' }}
      </button>
    </div>
  </div>
</template>
