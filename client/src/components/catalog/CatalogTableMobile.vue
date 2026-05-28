<script setup>
/**
 * Render the phone-specific compact catalog list.
 *
 * This layout is intentionally not a table. On narrow screens the desktop
 * column model disappears and every item collapses to one compact list row
 * with fixed rhythm and width-safe text handling.
 */
import CatalogTableRowMobile from './CatalogTableRowMobile.vue'

const props = defineProps({
  items: {
    type: Array,
    required: true,
  },
  collection: {
    type: String,
    required: true,
  },
})
</script>

<template>
  <div class="md:hidden">
    <CatalogTableRowMobile
      v-for="item in props.items"
      :key="`${props.collection}:${item._id}`"
      :track="item"
      :collection="props.collection"
    />
  </div>
</template>
