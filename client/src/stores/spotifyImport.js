/**
 * Client store for Spotify import state.
 *
 * The store keeps admin-facing loading/error/result state for the navbar while
 * leaving OAuth, persistence, and summary generation on the backend.
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from '../api/spotifyImport.js'

/**
 * Client-visible Spotify import state for the admin navbar flow.
 *
 * The backend session remains the source of truth for import completion and
 * summary data. The store only orchestrates start/status requests and exposes
 * UI-friendly loading and error state to the SPA shell.
 */
export const useSpotifyImportStore = defineStore('spotifyImport', () => {
  const loading = ref(false)
  const lastResult = ref(null)
  const error = ref(null)

  /**
   * Redirect the browser into the Spotify OAuth flow.
   */
  async function startImport() {
    loading.value = true
    error.value = null
    try {
      const { data } = await api.startSpotifyImport()
      if (typeof window !== 'undefined' && data?.authorizationUrl) {
        window.location.assign(data.authorizationUrl)
      }
      return data
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to start Spotify import'
      throw e
    } finally {
      loading.value = false
    }
  }

  /**
   * Mirror the most recent import summary from the server session.
   */
  async function refreshStatus() {
    loading.value = true
    error.value = null
    try {
      const { data } = await api.getSpotifyImportStatus()
      lastResult.value = data
      return data
    } catch (e) {
      error.value = e?.response?.data?.error ?? 'Failed to load Spotify import status'
      throw e
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    lastResult,
    error,
    startImport,
    refreshStatus,
  }
})
