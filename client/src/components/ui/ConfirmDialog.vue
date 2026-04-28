<script setup>
defineProps({ message: { type: String, default: 'Are you sure?' }, visible: Boolean })
defineEmits(['confirm', 'cancel'])
</script>

<template>
  <Transition name="fade">
    <div v-if="visible" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60" @click.self="$emit('cancel')">
      <div class="bg-[hsl(0,0%,14%)] rounded-xl p-6 w-80 space-y-4 shadow-xl">
        <p class="text-sm text-white">{{ message }}</p>
        <div class="flex gap-3">
          <button @click="$emit('cancel')" class="flex-1 py-2 rounded bg-[hsl(0,0%,22%)] text-sm hover:bg-[hsl(0,0%,28%)]">Cancel</button>
          <button @click="$emit('confirm')" class="flex-1 py-2 rounded bg-red-600 text-sm hover:bg-red-500">Delete</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
