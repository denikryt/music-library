/**
 * Server port resolution tests.
 *
 * The production entrypoint must accept both `npm start -- --port 6001` and
 * `npm start -- --port=6001` while still honoring `PORT` and the default.
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const { resolvePort } = require("../src/server/resolvePort.js");

test("resolvePort prefers explicit CLI args over environment and defaults", () => {
  assert.equal(resolvePort(["--port", "6001"], "5000"), "6001");
  assert.equal(resolvePort(["--port=6002"], "5000"), "6002");
  assert.equal(resolvePort([], "6003"), "6003");
  assert.equal(resolvePort([], undefined), 5000);
});
