<script setup>
import { computed } from 'vue'
import { galleryTagStyle, isGalleryTagSelected } from '../../utils/galleryTagFilter.js'

const props = defineProps({
  tags: { type: Array, default: () => [] },
  selectedTags: { type: Array, default: () => [] },
  containerClass: { type: String, default: 'flex flex-wrap gap-1' },
  chipClass: {
    type: String,
    default: 'cursor-pointer rounded px-1.5 py-0.5 text-xs transition hover:brightness-110',
  },
  emptyLabel: { type: String, default: '' },
  emptyClass: { type: String, default: 'text-gray-600 text-xs' },
})
const emit = defineEmits(['toggle-tag'])

/**
 * Keep the click contract for visual tag filters in one component.
 *
 * Gallery cards and table rows render different surrounding layouts, but a tag
 * chip always emits the same toggle action and never owns collection state.
 */
function toggleTag(tag) {
  emit('toggle-tag', tag)
}

/**
 * Compute active/inactive tag styles once from the shared filter helpers.
 *
 * This ensures every view uses identical selected-tag comparison and selected
 * color treatment while allowing parents to choose only layout classes.
 */
const tagStyles = computed(() => {
  const styles = new Map()
  for (const tag of props.tags || []) {
    styles.set(
      tag,
      galleryTagStyle(tag, isGalleryTagSelected(props.selectedTags, tag)),
    )
  }
  return styles
})
</script>

<template>
  <div :class="containerClass">
    <button
      v-for="tag in tags"
      :key="tag"
      type="button"
      :style="tagStyles.get(tag)"
      :class="chipClass"
      @click.stop="toggleTag(tag)"
    >
      {{ tag }}
    </button>
    <span v-if="!tags?.length && emptyLabel" :class="emptyClass">{{ emptyLabel }}</span>
  </div>
</template>
