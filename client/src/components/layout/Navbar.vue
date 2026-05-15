<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useTracksStore } from '../../stores/tracks'
import { useAuthStore } from '../../stores/auth'

const url = ref('')
const loading = ref(false)
const error = ref(null)
const store = useTracksStore()
const authStore = useAuthStore()
const router = useRouter()

/**
 * Submit a new track URL from the admin navbar.
 *
 * This stays admin-only because the server rejects unauthenticated writes and
 * the navbar mirrors that rule by hiding the input for guests.
 */
async function addTrack() {
  if (!url.value) return
  loading.value = true
  error.value = null
  try {
    await store.addTrack(url.value)
    url.value = ''
  } catch (e) {
    error.value = store.error ?? 'Failed to add track'
  } finally {
    loading.value = false
  }
}

/**
 * Log the current admin out and move the browser back to the login screen.
 *
 * The redirect makes the state change obvious to the operator instead of
 * leaving them on a stale admin-capable screen.
 */
async function logout() {
  loading.value = true
  error.value = null
  try {
    const result = await authStore.logout()
    await router.push(result?.redirectPath || '/login')
  } catch {
    error.value = 'Failed to log out'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <nav class="flex flex-col px-6 py-3 bg-[hsl(0,0%,10%)]">
    <div class="flex items-center gap-4">
      <RouterLink to="/" class="font-bold text-lg shrink-0">Music Library</RouterLink>
      <input
        v-if="authStore.authenticated"
        v-model="url"
        @keydown.enter="addTrack"
        :disabled="loading"
        placeholder="Add track URL..."
        :class="[
          'flex-1 bg-[hsl(0,0%,15%)] rounded px-3 py-1.5 text-sm outline-none focus:ring-1',
          error ? 'ring-1 ring-red-500' : 'focus:ring-white/20'
        ]"
      />
      <p v-else class="text-sm text-gray-400">Public read-only catalog</p>
      <p
        v-if="authStore.authenticated && authStore.user?.username"
        class="text-sm text-gray-300"
      >
        Admin: {{ authStore.user.username }}
      </p>
      <a
        v-else
        @click.prevent="router.push('/login')"
        href="/login"
        class="rounded bg-white/10 px-3 py-1.5 text-sm text-white transition hover:bg-white/20"
      >
        Login
      </a>
      <button
        v-if="authStore.authenticated"
        type="button"
        class="rounded bg-white/10 px-3 py-1.5 text-sm text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="loading"
        @click="logout"
      >
        Logout
      </button>
    </div>
    <p v-if="error" class="mt-1 text-xs text-red-400 pl-0">{{ error }}</p>
  </nav>
</template>
