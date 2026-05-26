/**
 * Browser API helpers for the admin-only Spotify import flow.
 *
 * The SPA does not talk to Spotify directly; it only starts the backend OAuth
 * flow and reads the latest import summary from the server session.
 */

import { apiClient } from './http.js'

/**
 * Start one admin-only Spotify import flow and return the authorization URL.
 */
export const startSpotifyImport = () => apiClient.get('/spotify/import/start')

/**
 * Fetch the latest Spotify import status kept in the current admin session.
 */
export const getSpotifyImportStatus = () => apiClient.get('/spotify/import/status')
