<script setup>
/**
 * Admin/public navigation shell.
 *
 * The navbar owns lightweight admin actions that should be available from
 * anywhere in the SPA: add-track by URL, Spotify import, and logout.
 */

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTracksStore } from '../../stores/tracks'
import { useAlbumsStore } from '../../stores/albums'
import { useAuthStore } from '../../stores/auth'
import { useSpotifyImportStore } from '../../stores/spotifyImport'

const url = ref('')
const addTrackLoading = ref(false)
const logoutLoading = ref(false)
const lastHandledSpotifyMarker = ref('')
const error = ref(null)
const store = useTracksStore()
const albumsStore = useAlbumsStore()
const authStore = useAuthStore()
const spotifyImportStore = useSpotifyImportStore()
const router = useRouter()
const route = useRoute()

/**
 * Keep the navbar disabled while any admin action is in flight.
 */
const loading = computed(() => addTrackLoading.value || logoutLoading.value || spotifyImportStore.loading)

/**
 * Build a compact status summary after one Spotify import callback finishes.
 */
const spotifyImportMessage = computed(() => {
  const result = spotifyImportStore.lastResult
  if (!result || !route.query.spotifyImport) {
    return ''
  }

  if (result.status === 'completed') {
    return `Spotify import completed. Tracks: +${result.tracks?.created || 0}, skipped ${result.tracks?.skipped || 0}. Albums: +${result.albums?.created || 0}, skipped ${result.albums?.skipped || 0}.`
  }

  if (result.status === 'error') {
    return result.errors?.import || 'Spotify import failed.'
  }

  return ''
})

/**
 * Normalize one route query value into a plain string marker.
 */
function getSpotifyImportMarker(queryValue) {
  if (Array.isArray(queryValue)) {
    return typeof queryValue[0] === 'string' ? queryValue[0] : ''
  }
  return typeof queryValue === 'string' ? queryValue : ''
}

/**
 * Submit a new track URL from the admin navbar.
 *
 * This stays admin-only because the server rejects unauthenticated writes and
 * the navbar mirrors that rule by hiding the input for guests.
 */
async function addTrack() {
  if (!url.value) return
  addTrackLoading.value = true
  error.value = null
  try {
    await store.addTrack(url.value)
    url.value = ''
  } catch (e) {
    error.value = store.error ?? 'Failed to add track'
  } finally {
    addTrackLoading.value = false
  }
}

/**
 * Start the admin-only Spotify import flow.
 *
 * The backend returns an authorization URL and the browser leaves the SPA for
 * Spotify; on callback the SPA reads the import summary back from the session.
 */
async function startSpotifyImport() {
  error.value = null
  try {
    await spotifyImportStore.startImport()
  } catch {
    error.value = spotifyImportStore.error ?? 'Failed to start Spotify import'
  }
}

/**
 * Log the current admin out and move the browser back to the login screen.
 *
 * The redirect makes the state change obvious to the operator instead of
 * leaving them on a stale admin-capable screen.
 */
async function logout() {
  logoutLoading.value = true
  error.value = null
  try {
    const result = await authStore.logout()
    await router.push(result?.redirectPath || '/login')
  } catch {
    error.value = 'Failed to log out'
  } finally {
    logoutLoading.value = false
  }
}

/**
 * Pull the latest import summary from the backend after one OAuth callback.
 *
 * The query marker is handled only once per browser navigation so repeated
 * reactive updates do not re-run the import-summary fetch endlessly.
 */
async function refreshSpotifyImportStatusIfNeeded(marker) {
  if (!authStore.authenticated || !marker || lastHandledSpotifyMarker.value === marker) {
    return
  }

  lastHandledSpotifyMarker.value = marker
  error.value = null

  try {
    const result = await spotifyImportStore.refreshStatus()

    // Refresh both collections because one import action may create documents
    // in `tracks` and `albums` within the same callback cycle.
    if (result?.status === 'completed') {
      await Promise.allSettled([
        store.fetchTracks('track'),
        albumsStore.fetchAlbums(),
      ])
    }
  } catch {
    error.value = spotifyImportStore.error ?? 'Failed to load Spotify import status'
  }
}

onMounted(() => {
  refreshSpotifyImportStatusIfNeeded(getSpotifyImportMarker(route.query.spotifyImport))
})

watch(
  () => [authStore.authenticated, route.query.spotifyImport],
  ([authenticated, queryMarker]) => {
    if (!authenticated) {
      return
    }
    refreshSpotifyImportStatusIfNeeded(getSpotifyImportMarker(queryMarker))
  },
)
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
      <button
        v-if="authStore.authenticated"
        type="button"
        class="rounded bg-emerald-700/80 px-3 py-1.5 text-sm text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="loading"
        @click="startSpotifyImport"
      >
        Load from Spotify
      </button>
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
    <p v-else-if="spotifyImportMessage" class="mt-1 text-xs text-emerald-300 pl-0">{{ spotifyImportMessage }}</p>
  </nav>
</template>
