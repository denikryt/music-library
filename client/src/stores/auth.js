import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiClient } from '../api/http.js'

/**
 * Client-side auth visibility store.
 *
 * The store owns the SPA-facing auth workflow while still treating the backend
 * session as the source of truth.
 */
export const useAuthStore = defineStore('auth', () => {
  const authenticated = ref(false)
  const user = ref(null)
  const loaded = ref(false)

  /**
   * Clear the locally visible session state after logout or unauthorized
   * recovery so admin-only controls disappear without a hard refresh.
   */
  function clearSessionState() {
    authenticated.value = false
    user.value = null
    loaded.value = true
  }

  /**
   * Mirror the current server session into client-visible auth state.
   *
   * The SPA never trusts stale local state for admin controls because the
   * server remains the source of truth for the session.
   */
  async function fetchSession() {
    try {
      const { data } = await apiClient.get('/auth/session')
      authenticated.value = Boolean(data?.authenticated)
      user.value = data?.user ?? null
    } catch {
      clearSessionState()
    } finally {
      loaded.value = true
    }
  }

  /**
   * Authenticate through the backend API and refresh local auth visibility.
   *
   * The returned redirect path lets the router decide where the admin should
   * land after login without duplicating backend safety rules.
   */
  async function login(credentials) {
    const { data } = await apiClient.post('/auth/login', credentials)
    authenticated.value = Boolean(data?.authenticated)
    user.value = data?.user ?? null
    loaded.value = true
    return data
  }

  /**
   * End the current admin session through the real logout endpoint.
   *
   * The store clears local visibility state only after the server confirms the
   * session is gone, which keeps admin controls aligned with backend reality.
   */
  async function logout() {
    const { data } = await apiClient.post('/auth/logout')
    authenticated.value = Boolean(data?.authenticated)
    user.value = data?.user ?? null
    loaded.value = true
    return data
  }

  return { authenticated, user, loaded, clearSessionState, fetchSession, login, logout }
})
