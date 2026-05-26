import axios from 'axios'
import { useAuthStore } from '../stores/auth.js'

/**
 * Normalize one request method for protected-route classification.
 */
function normalizeMethod(method) {
  return typeof method === 'string' ? method.trim().toLowerCase() : 'get'
}

/**
 * Build a safe login redirect target from the current protected page.
 */
export function buildLoginRedirectPath(currentPath = '') {
  const normalizedPath = typeof currentPath === 'string' ? currentPath.trim() : ''
  if (!normalizedPath || !normalizedPath.startsWith('/')) {
    return '/login'
  }
  return `/login?next=${encodeURIComponent(normalizedPath)}`
}

/**
 * Decide whether one unauthorized HTTP response came from a protected admin
 * action that should force the SPA back to the login screen.
 */
export function isProtectedUnauthorizedRequest(requestConfig = {}) {
  const method = normalizeMethod(requestConfig.method)
  const baseURL = typeof requestConfig.baseURL === 'string' ? requestConfig.baseURL : ''
  const url = typeof requestConfig.url === 'string' ? requestConfig.url : ''
  const normalizedUrl = url.startsWith('/') ? url : `/${url}`
  const requestPath = `${baseURL}${normalizedUrl}`

  // Invalid login attempts are user-facing validation, not session expiry.
  if (requestPath === '/api/auth/login') {
    return false
  }

  // Public reads stay guest-accessible. Everything else should be treated as
  // an expired/stale admin session and force the SPA back through login.
  if (method === 'get') {
    if (requestPath.startsWith('/api/auth/session')) return false
    if (requestPath.startsWith('/api/tracks')) return false
    if (requestPath.startsWith('/api/albums')) return false
    if (requestPath.startsWith('/api/review')) return false
    if (requestPath.startsWith('/api/tags')) return false
    if (requestPath.startsWith('/api/artists')) return false
    return true
  }

  return true
}

/**
 * Apply one unauthorized-response recovery decision to the auth store and
 * return the redirect path when the caller should move the browser to login.
 */
export function recoverFromUnauthorizedResponse({
  authStore,
  requestConfig,
  currentPath = '',
  redirect,
}) {
  if (!isProtectedUnauthorizedRequest(requestConfig)) {
    return null
  }

  if (authStore && typeof authStore.clearSessionState === 'function') {
    authStore.clearSessionState()
  }

  const loginPath = buildLoginRedirectPath(currentPath)
  if (typeof redirect === 'function') {
    redirect(loginPath)
  }
  return loginPath
}

/**
 * Install one shared interceptor that converts protected `401` responses into
 * a local auth reset plus a redirect back to the login screen.
 */
function installUnauthorizedRecoveryInterceptor(client) {
  client.interceptors.response.use(
    response => response,
    error => {
      if (error?.response?.status === 401) {
        try {
          const authStore = useAuthStore()
          recoverFromUnauthorizedResponse({
            authStore,
            requestConfig: error.config,
            currentPath: typeof window !== 'undefined'
              ? `${window.location.pathname}${window.location.search || ''}`
              : '',
            redirect(pathname) {
              if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
                window.location.assign(pathname)
              }
            },
          })
        } catch {
          // Ignore recovery failures and surface the original unauthorized error.
        }
      }

      return Promise.reject(error)
    },
  )
}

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

installUnauthorizedRecoveryInterceptor(apiClient)
installUnauthorizedRecoveryInterceptor(rootClient)
