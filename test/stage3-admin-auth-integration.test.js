/**
 * Runtime-style tests for stage 3 admin/auth integration helpers.
 *
 * These assertions protect the browser-side unauthorized recovery contract:
 * public review reads must not kick guests to login, while protected admin
 * mutations must clear stale auth state and force the SPA back to `/login`.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Load the ESM HTTP helper module from the client bundle context.
 */
async function loadHttpModule() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "../client/src/api/http.js"),
  ).href;

  return import(moduleUrl);
}

test("public review reads are not treated as protected unauthorized actions", async () => {
  const { isProtectedUnauthorizedRequest } = await loadHttpModule();

  assert.equal(
    isProtectedUnauthorizedRequest({ url: "/review", method: "get", baseURL: "/api" }),
    false,
  );
  assert.equal(
    isProtectedUnauthorizedRequest({ url: "/review/abc123", method: "get", baseURL: "/api" }),
    false,
  );
});

test("protected spotify import reads are treated as admin-only unauthorized actions", async () => {
  const { isProtectedUnauthorizedRequest } = await loadHttpModule();

  assert.equal(
    isProtectedUnauthorizedRequest({ url: "/spotify/import/start", method: "get", baseURL: "/api" }),
    true,
  );
  assert.equal(
    isProtectedUnauthorizedRequest({ url: "/spotify/import/status", method: "get", baseURL: "/api" }),
    true,
  );
});

test("protected admin mutations trigger auth reset and redirect to login", async () => {
  const { recoverFromUnauthorizedResponse } = await loadHttpModule();

  const calls = [];
  const authStore = {
    clearSessionState() {
      calls.push("clear");
    },
  };

  const outcome = recoverFromUnauthorizedResponse({
    authStore,
    requestConfig: { url: "/review/abc123/approve-track", method: "post", baseURL: "/api" },
    currentPath: "/review/abc123",
    redirect(pathname) {
      calls.push(`redirect:${pathname}`);
    },
  });

  assert.equal(outcome, "/login?next=%2Freview%2Fabc123");
  assert.deepEqual(calls, ["clear", "redirect:/login?next=%2Freview%2Fabc123"]);
});

test("invalid login requests do not trigger unauthorized recovery", async () => {
  const { recoverFromUnauthorizedResponse } = await loadHttpModule();

  const calls = [];
  const authStore = {
    clearSessionState() {
      calls.push("clear");
    },
  };

  const outcome = recoverFromUnauthorizedResponse({
    authStore,
    requestConfig: { url: "/auth/login", method: "post", baseURL: "/api" },
    currentPath: "/login",
    redirect(pathname) {
      calls.push(`redirect:${pathname}`);
    },
  });

  assert.equal(outcome, null);
  assert.deepEqual(calls, []);
});
