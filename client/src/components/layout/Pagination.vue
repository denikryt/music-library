<script setup>
const props = defineProps({ totalPages: Number, page: Number })
const emit = defineEmits(['update:page'])

function go(p) {
  if (p < 1 || p > props.totalPages) return
  emit('update:page', p)
}
</script>

<template>
  <div v-if="totalPages > 1" class="flex items-center justify-center gap-2 py-4">
    <button @click="go(page - 1)" :disabled="page <= 1" class="px-3 py-1 rounded bg-[hsl(0,0%,18%)] disabled:opacity-40">
      ←
    </button>
    <span class="text-sm text-gray-400">{{ page }} / {{ totalPages }}</span>
    <button @click="go(page + 1)" :disabled="page >= totalPages" class="px-3 py-1 rounded bg-[hsl(0,0%,18%)] disabled:opacity-40">
      →
    </button>
  </div>
</template>
