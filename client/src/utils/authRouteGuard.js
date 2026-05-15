import { useAuthStore } from '../stores/auth.js'

/**
 * Resolve the browser navigation outcome for auth-sensitive routes.
 *
 * The guard keeps guest-only and admin-only route decisions separate from the
 * session-loading step so the router can rely on a single cached auth snapshot.
 */
export function resolveAuthRouteNavigation(to, authenticated) {
  if (to?.meta?.guestOnly && authenticated) {
    return '/tracks'
  }

  if (to?.meta?.adminOnly && !authenticated) {
    return { path: '/login', query: { next: to.fullPath } }
  }

  return true
}

/**
 * Build a route guard that hydrates auth state once and reuses it afterward.
 *
 * Re-checking the backend on every navigation is fragile in dev/proxy flows,
 * so the guard loads the server session only when the store has not been
 * initialized yet.
 */
export function createAuthRouteGuard(authStore) {
  return async function authRouteGuard(to) {
    const store = authStore ?? useAuthStore()

    if (!store.loaded) {
      await store.fetchSession()
    }

    return resolveAuthRouteNavigation(to, store.authenticated)
  }
}
