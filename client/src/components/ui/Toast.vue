<script setup>
import { watch } from 'vue'

const props = defineProps({
  message: String,
  type: { type: String, default: 'success' }, // 'success' | 'error'
  visible: Boolean,
})
const emit = defineEmits(['hide'])

watch(() => props.visible, (v) => {
  if (v) setTimeout(() => emit('hide'), 2500)
})
</script>

<template>
  <Transition name="toast">
    <div
      v-if="visible"
      :class="[
        'fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-lg text-sm font-medium shadow-lg z-50 pointer-events-none',
        type === 'error' ? 'bg-red-600 text-white' : 'bg-[hsl(0,0%,22%)] text-white'
      ]"
      role="status"
      aria-live="polite"
    >
      {{ message }}
    </div>
  </Transition>
</template>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: opacity 0.25s, transform 0.25s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateX(-50%) translateY(8px); }
</style>
