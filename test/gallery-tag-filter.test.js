/**
 * Runtime-style state tests for gallery tag filtering.
 *
 * The gallery interaction relies on deterministic tag-toggle behavior:
 * one click adds a tag, a second click removes it, and multiple distinct tags
 * can stay active at the same time. These assertions protect that user-facing
 * contract independently of rendering details.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Load the ESM gallery tag helper from the client bundle context.
 */
async function loadGalleryTagFilterModule() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "../client/src/utils/galleryTagFilter.js"),
  ).href;

  return import(moduleUrl);
}

test("tag filtering toggles one tag off and accumulates multiple distinct tags", async () => {
  const { toggleGalleryTagFilter } = await loadGalleryTagFilterModule();

  const afterFirstClick = toggleGalleryTagFilter([], "Andean");
  assert.deepEqual(afterFirstClick, ["Andean"]);

  const afterSecondTag = toggleGalleryTagFilter(afterFirstClick, "Bolivia");
  assert.deepEqual(afterSecondTag, ["Andean", "Bolivia"]);

  const afterToggleOff = toggleGalleryTagFilter(afterSecondTag, "Andean");
  assert.deepEqual(afterToggleOff, ["Bolivia"]);
});

test("selected gallery tags render with stronger contrast than idle tags", async () => {
  const { galleryTagStyle } = await loadGalleryTagFilterModule();

  const idleStyle = galleryTagStyle("Andean", false);
  const selectedStyle = galleryTagStyle("Andean", true);

  assert.notEqual(selectedStyle.background, idleStyle.background);
  assert.notEqual(selectedStyle.color, idleStyle.color);
  assert.match(idleStyle.background, /18%\)$/);
  assert.match(selectedStyle.background, /44%\)$/);
});

test("gallery card navigation targets read-only view for guests and edit view for admins", async () => {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "../client/src/utils/itemCardNavigation.js"),
  ).href;
  const { buildGalleryItemPath } = await import(moduleUrl);

  assert.equal(buildGalleryItemPath("abc123", false, { collection: "track" }), "/view/track/abc123");
  assert.equal(buildGalleryItemPath("abc123", true, { collection: "track" }), "/edit/track/abc123");
});

test("review gallery navigation keeps review items inside the dedicated review edit path", async () => {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "../client/src/utils/itemCardNavigation.js"),
  ).href;
  const { buildGalleryItemPath, isAlbumLikeItem } = await import(moduleUrl);

  assert.equal(
    buildGalleryItemPath("review123", true, { collection: "review" }),
    "/review/review123",
  );
  assert.equal(isAlbumLikeItem({ type: "album" }), true);
  assert.equal(isAlbumLikeItem({ type: "track" }), false);
});
