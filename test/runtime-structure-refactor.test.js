/**
 * Runtime-oriented regression tests for the structural refactor.
 *
 * These checks lock the intended refactor destination before implementation:
 * shared item routes disappear, navigation becomes collection-aware, and the
 * collection registry exposes one explicit runtime contract for the SPA.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Load one ESM module from the client bundle.
 */
async function importClientModule(relativePath) {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "..", relativePath),
  ).href;

  return import(moduleUrl);
}

test("collection-aware navigation uses explicit collection paths for guest and admin detail flows", async () => {
  const { buildGalleryItemPath, buildDiscordPostPath } = await importClientModule(
    "client/src/utils/itemCardNavigation.js",
  );

  assert.equal(
    buildGalleryItemPath("track123", false, { collection: "track" }),
    "/view/track/track123",
  );
  assert.equal(
    buildGalleryItemPath("track123", true, { collection: "track" }),
    "/edit/track/track123",
  );
  assert.equal(
    buildGalleryItemPath("album123", false, { collection: "album" }),
    "/view/album/album123",
  );
  assert.equal(
    buildGalleryItemPath("album123", true, { collection: "album" }),
    "/edit/album/album123",
  );
  assert.equal(
    buildGalleryItemPath("review123", false, { collection: "review" }),
    "/review/review123",
  );
  assert.equal(
    buildDiscordPostPath("track123", { collection: "track" }),
    "/post/track/track123",
  );
  assert.equal(
    buildDiscordPostPath("album123", { collection: "album" }),
    "/post/album/album123",
  );
});

test("collection registry resolves explicit fetch and selection contracts for each collection type", async () => {
  const { createCollectionRegistry } = await importClientModule(
    "client/src/catalog/collectionRegistry.js",
  );

  const calls = [];
  const tracksStore = { kind: "tracks", fetchTracks(type) { calls.push(["tracks", type]); } };
  const albumsStore = { kind: "albums", fetchAlbums() { calls.push(["albums"]); } };
  const reviewStore = { kind: "review", fetchReview() { calls.push(["review"]); } };

  const registry = createCollectionRegistry({
    tracksStore,
    albumsStore,
    reviewStore,
  });

  assert.equal(registry.track.store.kind, "tracks");
  assert.equal(registry.album.store.kind, "albums");
  assert.equal(registry.review.store.kind, "review");

  registry.track.fetch();
  registry.album.fetch();
  registry.review.fetch();

  assert.deepEqual(calls, [
    ["tracks", "track"],
    ["albums"],
    ["review"],
  ]);
});

test("navbar and toolbar drop helper copy and use icon-only toggle controls", () => {
  const navbarSource = require("node:fs").readFileSync(
    path.join(__dirname, "../client/src/components/layout/Navbar.vue"),
    "utf8",
  );
  const toolbarSource = require("node:fs").readFileSync(
    path.join(__dirname, "../client/src/components/layout/Toolbar.vue"),
    "utf8",
  );

  assert.doesNotMatch(navbarSource, /Public read-only catalog/);
  assert.doesNotMatch(toolbarSource, /Manage your library items/);
  assert.doesNotMatch(toolbarSource, /Browse your collection/);
  assert.doesNotMatch(toolbarSource, /<select/);
  assert.doesNotMatch(toolbarSource, />Newest</);
  assert.doesNotMatch(toolbarSource, />Oldest</);
  assert.doesNotMatch(toolbarSource, />Gallery</);
  assert.doesNotMatch(toolbarSource, />List</);
  assert.match(toolbarSource, /aria-label="Toggle sort order"/);
  assert.match(toolbarSource, /aria-label="Toggle view mode"/);
});
