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
  const bottombarSource = require("node:fs").readFileSync(
    path.join(__dirname, "../client/src/components/layout/Bottombar.vue"),
    "utf8",
  );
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
  assert.match(bottombarSource, /buildCatalogSectionPath/);
});

test("section navigation keeps the current gallery or list mode when switching catalog tabs", async () => {
  const { buildCatalogSectionPath } = await importClientModule(
    "client/src/utils/catalogSectionNavigation.js",
  );

  assert.equal(buildCatalogSectionPath("/tracks", "album"), "/albums");
  assert.equal(buildCatalogSectionPath("/list/tracks", "album"), "/list/albums");
  assert.equal(buildCatalogSectionPath("/list/albums", "review"), "/list/review");
  assert.equal(buildCatalogSectionPath("/review", "track"), "/tracks");
  assert.equal(buildCatalogSectionPath("/artists", "track"), "/tracks");
});

test("catalog view mode is persisted and reused after leaving a catalog detail page", async () => {
  const { getStoredCatalogViewMode, setStoredCatalogViewMode } = await importClientModule(
    "client/src/utils/catalogViewMode.js",
  );
  const { buildCatalogSectionPath } = await importClientModule(
    "client/src/utils/catalogSectionNavigation.js",
  );

  const previousWindow = global.window;
  const storage = new Map();

  global.window = {
    localStorage: {
      getItem(key) {
        return storage.has(key) ? storage.get(key) : null;
      },
      setItem(key, value) {
        storage.set(key, String(value));
      },
    },
  };

  try {
    setStoredCatalogViewMode('table');
    assert.equal(getStoredCatalogViewMode(), 'table');
    assert.equal(buildCatalogSectionPath('/view/track/123', 'album'), '/list/albums');

    setStoredCatalogViewMode('gallery');
    assert.equal(buildCatalogSectionPath('/edit/track/123', 'review'), '/review');
  } finally {
    global.window = previousWindow;
  }
});
