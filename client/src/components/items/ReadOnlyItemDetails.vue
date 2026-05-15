<script setup>
import { computed } from 'vue'
import ItemPreviewStrip from './ItemPreviewStrip.vue'
import { buildReadOnlyItemSections } from '../../utils/readOnlyItemSections.js'
import { tagColor } from '../../utils/tagColor.js'

const props = defineProps({
  item: Object,
})

/**
 * Derive display-only metadata sections for the guest detail screen.
 */
const sections = computed(() => buildReadOnlyItemSections(props.item))

/**
 * Reuse the same top preview strip as the admin edit screen.
 */
const visibleTags = computed(() => Array.isArray(props.item?.tags) ? props.item.tags : [])
</script>

<template>
  <div class="space-y-6">
    <ItemPreviewStrip :item="item" />

    <section
      v-for="section in sections"
      :key="section.title"
      class="rounded-2xl border border-white/10 bg-[hsl(0,0%,10%)] p-5"
    >
      <p class="text-xs uppercase tracking-[0.2em] text-gray-500">{{ section.title }}</p>
      <div class="mt-4 space-y-4">
        <div v-for="row in section.rows" :key="row.label" class="space-y-1">
          <p class="text-xs font-medium uppercase tracking-wide text-gray-500">{{ row.label }}</p>
          <a
            v-if="row.href"
            :href="row.href"
            target="_blank"
            rel="noreferrer"
            class="break-all text-sm text-blue-300 transition hover:text-blue-200"
          >
            {{ row.value }}
          </a>
          <p
            v-else
            :class="row.multiline ? 'whitespace-pre-wrap text-sm text-gray-200' : 'text-sm text-gray-200'"
          >
            {{ row.value }}
          </p>
        </div>
      </div>
    </section>

    <section
      v-if="visibleTags.length"
      class="rounded-2xl border border-white/10 bg-[hsl(0,0%,10%)] p-5"
    >
      <p class="text-xs uppercase tracking-[0.2em] text-gray-500">Tags</p>
      <div class="mt-4 flex flex-wrap gap-2">
        <span
          v-for="tag in visibleTags"
          :key="tag"
          :style="tagColor(tag)"
          class="rounded px-2 py-0.5 text-sm"
        >
          {{ tag }}
        </span>
      </div>
    </section>
  </div>
</template>
