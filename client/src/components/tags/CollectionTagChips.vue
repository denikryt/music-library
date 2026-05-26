<script setup>
import { computed } from 'vue'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useReviewStore } from '../../stores/review'
import { createCollectionRegistry, normalizeCollectionType } from '../../catalog/collectionRegistry.js'
import TagChipList from './TagChipList.vue'

const props = defineProps({
  tags: { type: Array, default: () => [] },
  collection: { type: String, default: 'track' },
  containerClass: { type: String, default: 'flex flex-wrap gap-1' },
  chipClass: {
    type: String,
    default: 'cursor-pointer rounded px-1.5 py-0.5 text-xs transition hover:brightness-110',
  },
  emptyLabel: { type: String, default: '' },
  emptyClass: { type: String, default: 'text-gray-600 text-xs' },
})

const tracksStore = useTracksStore()
const albumsStore = useAlbumsStore()
const reviewStore = useReviewStore()
const registry = createCollectionRegistry({
  tracksStore,
  albumsStore,
  reviewStore,
})

/**
 * Resolve the collection that owns this rendered tag list.
 *
 * Cards and table rows pass their collection identity into this component, so
 * the same click path updates the same Pinia store regardless of layout.
 */
const collectionType = computed(() => normalizeCollectionType(props.collection))

/**
 * Expose the active collection registry entry to the chip click handler.
 *
 * Keeping this lookup here prevents gallery cards and table rows from copying
 * store-selection logic or accidentally writing album clicks into track state.
 */
const collectionEntry = computed(() => registry[collectionType.value] || registry.track)

/**
 * Drive selected chip styling directly from the owning collection store.
 *
 * The selected state is intentionally not passed through views or rows; this
 * keeps visual feedback in sync with the exact store that the click mutates.
 */
const selectedTags = computed(() => collectionEntry.value.store.selectedTags)

/**
 * Toggle one tag filter and reload the owning collection.
 *
 * This is the single end-to-end tag-filter action shared by gallery cards and
 * table rows: toggle selected state, reset pagination, clear track-only
 * untagged mode when selecting concrete tags, then fetch the filtered page.
 */
function toggleTag(tag) {
  collectionEntry.value.toggleTag(tag)
  collectionEntry.value.resetPage()

  // A concrete track tag and the special untagged-only mode are mutually
  // exclusive because they describe different filter predicates.
  if (collectionType.value === 'track') {
    tracksStore.includeUntagged = false
  }

  return collectionEntry.value.fetch()
}
</script>

<template>
  <TagChipList
    :tags="tags"
    :selected-tags="selectedTags"
    :container-class="containerClass"
    :chip-class="chipClass"
    :empty-label="emptyLabel"
    :empty-class="emptyClass"
    @toggle-tag="toggleTag"
  />
</template>
