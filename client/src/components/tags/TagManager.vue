<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  allTags: { type: Array, default: () => [] },
  albumTags: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:modelValue'])

const input = ref('')

const filtered = computed(() =>
  props.allTags.filter(t =>
    t.toLowerCase().includes(input.value.toLowerCase()) && !props.modelValue.includes(t)
  )
)

function addTag(tag) {
  if (tag && !props.modelValue.includes(tag)) {
    emit('update:modelValue', [...props.modelValue, tag])
    input.value = ''
  }
}

function removeTag(tag) {
  emit('update:modelValue', props.modelValue.filter(t => t !== tag))
}

function inheritFromAlbum() {
  const merged = [...new Set([...props.modelValue, ...props.albumTags])]
  emit('update:modelValue', merged)
}
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap gap-2">
      <span
        v-for="tag in modelValue" :key="tag"
        class="flex items-center gap-1 bg-[hsl(0,0%,20%)] rounded px-2 py-0.5 text-sm"
      >
        {{ tag }}
        <button @click="removeTag(tag)" class="text-gray-400 hover:text-white">×</button>
      </span>
    </div>

    <input
      v-model="input"
      @keydown.enter.prevent="addTag(input)"
      placeholder="Add tag..."
      class="w-full bg-[hsl(0,0%,15%)] rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-white/20"
    />

    <div v-if="filtered.length" class="flex flex-wrap gap-1">
      <button
        v-for="s in filtered" :key="s"
        @click="addTag(s)"
        class="text-xs bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,25%)] rounded px-2 py-0.5"
      >
        {{ s }}
      </button>
    </div>

    <button
      v-if="albumTags.length"
      @click="inheritFromAlbum"
      class="text-xs text-blue-400 hover:text-blue-300"
    >
      Inherit from album
    </button>
  </div>
</template>
