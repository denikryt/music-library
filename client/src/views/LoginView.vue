<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref(null)

/**
 * Preserve only in-app next paths so login cannot be abused for open redirects.
 */
const nextPath = computed(() => {
  const raw = typeof route.query.next === 'string' ? route.query.next : ''
  return raw.startsWith('/') ? raw : ''
})

/**
 * Submit SPA login credentials to the backend session API.
 *
 * The view uses the backend-provided redirect target so successful login
 * follows the same safety rules in every client entry point.
 */
async function submit() {
  loading.value = true
  error.value = null

  try {
    const result = await authStore.login({
      username: username.value,
      password: password.value,
      next: nextPath.value,
    })

    await router.replace(result?.redirectPath || '/admin')
  } catch (requestError) {
    error.value = requestError?.response?.data?.error ?? 'Failed to log in'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md items-center px-6 py-10">
    <form
      class="w-full rounded-2xl border border-white/10 bg-[hsl(0,0%,10%)] p-6 shadow-2xl shadow-black/20"
      @submit.prevent="submit"
    >
      <div class="mb-6">
        <p class="text-xs uppercase tracking-[0.25em] text-gray-500">Admin Access</p>
        <h1 class="mt-2 text-2xl font-semibold text-white">Log in</h1>
        <p class="mt-2 text-sm text-gray-400">Only the admin account can mutate library data.</p>
      </div>

      <p v-if="error" class="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
        {{ error }}
      </p>

      <label class="mb-4 block">
        <span class="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-400">Username</span>
        <input
          v-model="username"
          type="text"
          autocomplete="username"
          required
          class="w-full rounded-lg bg-[hsl(0,0%,15%)] px-3 py-2 text-sm text-white outline-none ring-1 ring-transparent transition focus:ring-white/20"
        >
      </label>

      <label class="mb-6 block">
        <span class="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-400">Password</span>
        <input
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
          class="w-full rounded-lg bg-[hsl(0,0%,15%)] px-3 py-2 text-sm text-white outline-none ring-1 ring-transparent transition focus:ring-white/20"
        >
      </label>

      <div class="flex items-center gap-3">
        <button
          type="submit"
          :disabled="loading"
          class="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {{ loading ? 'Logging in…' : 'Login' }}
        </button>
        <RouterLink to="/tracks" class="text-sm text-gray-400 transition hover:text-white">
          Back to catalog
        </RouterLink>
      </div>
    </form>
  </div>
</template>
