/**
 * Runtime-style tests for the auth route guard.
 *
 * The router must reuse a hydrated session snapshot instead of querying the
 * backend on every navigation, otherwise a valid admin session can be mistaken
 * for guest state during SPA transitions.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Load the ESM auth guard helper from the client bundle context.
 */
async function loadAuthRouteGuardModule() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "../client/src/utils/authRouteGuard.js"),
  ).href;

  return import(moduleUrl);
}

test("cached auth state is reused once it has been hydrated", async () => {
  const { createAuthRouteGuard } = await loadAuthRouteGuardModule();

  let fetchCount = 0;
  const authStore = {
    loaded: true,
    authenticated: true,
    async fetchSession() {
      fetchCount += 1;
    },
  };
  const guard = createAuthRouteGuard(authStore);

  const outcome = await guard({ path: "/edit/123", fullPath: "/edit/123", meta: { adminOnly: true } });

  assert.equal(outcome, true);
  assert.equal(fetchCount, 0);
});

test("auth state is hydrated once before evaluating protected routes", async () => {
  const { createAuthRouteGuard } = await loadAuthRouteGuardModule();

  let fetchCount = 0;
  const authStore = {
    loaded: false,
    authenticated: false,
    async fetchSession() {
      fetchCount += 1;
      this.loaded = true;
      this.authenticated = true;
    },
  };
  const guard = createAuthRouteGuard(authStore);

  const outcome = await guard({ path: "/edit/123", fullPath: "/edit/123", meta: { adminOnly: true } });

  assert.equal(outcome, true);
  assert.equal(fetchCount, 1);
});

test("unauthenticated users are redirected to login for admin routes", async () => {
  const { createAuthRouteGuard } = await loadAuthRouteGuardModule();

  const authStore = {
    loaded: true,
    authenticated: false,
    async fetchSession() {
      throw new Error("should not be called");
    },
  };
  const guard = createAuthRouteGuard(authStore);

  const outcome = await guard({ path: "/edit/123", fullPath: "/edit/123", meta: { adminOnly: true } });

  assert.deepEqual(outcome, { path: "/login", query: { next: "/edit/123" } });
});

test("guest users can access public review routes without a login redirect", async () => {
  const { createAuthRouteGuard } = await loadAuthRouteGuardModule();

  const authStore = {
    loaded: true,
    authenticated: false,
    async fetchSession() {
      throw new Error("should not be called");
    },
  };
  const guard = createAuthRouteGuard(authStore);

  const listOutcome = await guard({ path: "/review", fullPath: "/review", meta: {} });
  const detailOutcome = await guard({ path: "/review/abc123", fullPath: "/review/abc123", meta: {} });

  assert.equal(listOutcome, true);
  assert.equal(detailOutcome, true);
});
