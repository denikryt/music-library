import axios from 'axios'

/**
 * Shared API client for browser requests that must preserve session cookies.
 *
 * The app uses one session cookie for both auth and catalog access. Keeping
 * credentials enabled here avoids subtle dev/proxy cases where a route check
 * or data fetch loses the cookie and incorrectly falls back to guest state.
 */
export const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

/**
 * Shared root client for browser routes that live outside `/api`.
 *
 * Discord-related browser lookups still need the same session cookie behavior,
 * so they reuse the same credential policy even though they hit the root path.
 */
export const rootClient = axios.create({
  baseURL: '/',
  withCredentials: true,
})
