<script setup>
import { computed } from 'vue'

const props = defineProps({ totalPages: Number, page: Number })
const emit = defineEmits(['update:page'])

function go(p) {
  if (p < 1 || p > props.totalPages) return
  emit('update:page', p)
}

const pages = computed(() => {
  const total = props.totalPages
  const cur = props.page
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const result = []
  result.push(1)
  if (cur > 3) result.push('…')
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) result.push(i)
  if (cur < total - 2) result.push('…')
  result.push(total)
  return result
})
</script>

<template>
  <div v-if="totalPages > 1" class="flex items-center justify-center gap-1 py-4 flex-wrap">
    <button
      @click="go(page - 1)"
      :disabled="page <= 1"
      class="px-3 py-1 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] disabled:opacity-40 text-sm"
    >←</button>

    <template v-for="p in pages" :key="p">
      <span v-if="p === '…'" class="px-2 py-1 text-gray-500 text-sm select-none">…</span>
      <button
        v-else
        @click="go(p)"
        :class="[
          'px-3 py-1 rounded text-sm transition',
          p === page
            ? 'bg-white/20 text-white font-medium'
            : 'bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] text-gray-300'
        ]"
      >{{ p }}</button>
    </template>

    <button
      @click="go(page + 1)"
      :disabled="page >= totalPages"
      class="px-3 py-1 rounded bg-[hsl(0,0%,18%)] hover:bg-[hsl(0,0%,24%)] disabled:opacity-40 text-sm"
    >→</button>
  </div>
</template>
