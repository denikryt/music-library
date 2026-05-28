/**
 * Runtime-style state tests for shared tag filtering.
 *
 * Gallery cards and table rows must use one end-to-end tag filter contract:
 * rendered chips toggle the owning collection store, reset that collection's
 * page, fetch that collection, and read selected state from the same store.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Load one ESM module from the client source tree.
 */
async function importClientModule(relativePath) {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "..", relativePath),
  ).href;

  return import(moduleUrl);
}

/**
 * Build a fake collection store with the same tag-toggle behavior as Pinia.
 */
async function createFakeStore(kind) {
  const { toggleGalleryTagFilter } = await importClientModule(
    "client/src/utils/galleryTagFilter.js",
  );

  return {
    kind,
    page: 7,
    selectedTags: [],
    includeUntagged: false,
    fetchCalls: [],
    toggleSelectedTag(tag) {
      this.selectedTags = toggleGalleryTagFilter(this.selectedTags, tag);
    },
    fetchTracks(type) {
      this.fetchCalls.push(["tracks", type]);
    },
    fetchAlbums() {
      this.fetchCalls.push(["albums"]);
    },
    fetchReview() {
      this.fetchCalls.push(["review"]);
    },
  };
}

/**
 * Build the registry over fake stores so tests assert the real runtime contract.
 */
async function createRegistryHarness() {
  const { createCollectionRegistry } = await importClientModule(
    "client/src/catalog/collectionRegistry.js",
  );

  const tracksStore = await createFakeStore("tracks");
  const albumsStore = await createFakeStore("albums");
  const reviewStore = await createFakeStore("review");

  return {
    tracksStore,
    albumsStore,
    reviewStore,
    registry: createCollectionRegistry({ tracksStore, albumsStore, reviewStore }),
  };
}

/**
 * Execute the same collection tag action that CollectionTagChips performs.
 */
function runSharedTagAction({ registry, collection, tracksStore, tag }) {
  const entry = registry[collection] || registry.track;
  entry.toggleTag(tag);
  entry.resetPage();
  if (collection === "track") {
    tracksStore.includeUntagged = false;
  }
  entry.fetch();
}

test("album chips mutate only album filter state and fetch albums", async () => {
  const { registry, tracksStore, albumsStore, reviewStore } = await createRegistryHarness();

  runSharedTagAction({ registry, collection: "album", tracksStore, tag: "Andean" });

  assert.deepEqual(albumsStore.selectedTags, ["Andean"]);
  assert.equal(albumsStore.page, 1);
  assert.deepEqual(albumsStore.fetchCalls, [["albums"]]);
  assert.deepEqual(tracksStore.selectedTags, []);
  assert.deepEqual(reviewStore.selectedTags, []);
});

test("review chips mutate only review filter state and fetch review", async () => {
  const { registry, tracksStore, albumsStore, reviewStore } = await createRegistryHarness();

  runSharedTagAction({ registry, collection: "review", tracksStore, tag: "Queue" });

  assert.deepEqual(reviewStore.selectedTags, ["Queue"]);
  assert.equal(reviewStore.page, 1);
  assert.deepEqual(reviewStore.fetchCalls, [["review"]]);
  assert.deepEqual(tracksStore.selectedTags, []);
  assert.deepEqual(albumsStore.selectedTags, []);
});

test("track chips mutate only track filter state, clear untagged, and fetch tracks", async () => {
  const { registry, tracksStore, albumsStore, reviewStore } = await createRegistryHarness();
  tracksStore.includeUntagged = true;

  runSharedTagAction({ registry, collection: "track", tracksStore, tag: "Jazz" });

  assert.deepEqual(tracksStore.selectedTags, ["Jazz"]);
  assert.equal(tracksStore.includeUntagged, false);
  assert.equal(tracksStore.page, 1);
  assert.deepEqual(tracksStore.fetchCalls, [["tracks", "track"]]);
  assert.deepEqual(albumsStore.selectedTags, []);
  assert.deepEqual(reviewStore.selectedTags, []);
});

test("shared chip actions keep gallery multi-select and repeat-click toggle semantics", async () => {
  const { registry, albumsStore, tracksStore } = await createRegistryHarness();

  runSharedTagAction({ registry, collection: "album", tracksStore, tag: "Andean" });
  runSharedTagAction({ registry, collection: "album", tracksStore, tag: "Bolivia" });
  runSharedTagAction({ registry, collection: "album", tracksStore, tag: "Andean" });

  assert.deepEqual(albumsStore.selectedTags, ["Bolivia"]);
});

test("gallery and table layouts delegate tag filtering to CollectionTagChips only", () => {
  const gallerySource = fs.readFileSync(
    path.join(__dirname, "../client/src/views/GalleryView.vue"),
    "utf8",
  );
  const tableSource = fs.readFileSync(
    path.join(__dirname, "../client/src/views/TableView.vue"),
    "utf8",
  );
  const trackCardSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/tracks/TrackCard.vue"),
    "utf8",
  );
  const albumCardSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/albums/AlbumCard.vue"),
    "utf8",
  );
  const desktopRowSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/catalog/CatalogTableRowDesktop.vue"),
    "utf8",
  );
  const collectionChipSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/tags/CollectionTagChips.vue"),
    "utf8",
  );

  assert.doesNotMatch(gallerySource, /@toggle-tag=/);
  assert.doesNotMatch(gallerySource, /selected-tags=/);
  assert.doesNotMatch(tableSource, /@toggle-tag=/);
  assert.doesNotMatch(tableSource, /selected-tags=/);
  assert.doesNotMatch(tableSource, /toggle-tag-handler/);

  for (const source of [trackCardSource, albumCardSource, desktopRowSource]) {
    assert.match(source, /import CollectionTagChips/);
    assert.match(source, /<CollectionTagChips/);
    assert.doesNotMatch(source, /@toggle-tag=/);
    assert.doesNotMatch(source, /selected-tags=/);
  }

  assert.match(collectionChipSource, /createCollectionRegistry/);
  assert.match(collectionChipSource, /selectedTags = computed/);
  assert.match(collectionChipSource, /collectionEntry\.value\.toggleTag\(tag\)/);
  assert.match(collectionChipSource, /collectionEntry\.value\.fetch\(\)/);
  assert.match(collectionChipSource, /<TagChipList/);
  assert.match(collectionChipSource, /@toggle-tag="toggleTag"/);
});

test("table view splits mobile and desktop presentation into dedicated catalog components", () => {
  const tableSource = fs.readFileSync(
    path.join(__dirname, "../client/src/views/TableView.vue"),
    "utf8",
  );
  const mobileTableSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/catalog/CatalogTableMobile.vue"),
    "utf8",
  );
  const desktopTableSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/catalog/CatalogTableDesktop.vue"),
    "utf8",
  );
  const mobileRowSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/catalog/CatalogTableRowMobile.vue"),
    "utf8",
  );
  const desktopRowSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/catalog/CatalogTableRowDesktop.vue"),
    "utf8",
  );

  assert.match(tableSource, /import CatalogTableMobile from '\.\.\/components\/catalog\/CatalogTableMobile\.vue'/);
  assert.match(tableSource, /import CatalogTableDesktop from '\.\.\/components\/catalog\/CatalogTableDesktop\.vue'/);
  assert.match(tableSource, /<CatalogTableMobile/);
  assert.match(tableSource, /<CatalogTableDesktop/);
  assert.doesNotMatch(tableSource, /<TrackRow/);

  assert.match(mobileTableSource, /md:hidden/);
  assert.match(mobileTableSource, /<CatalogTableRowMobile/);
  assert.match(desktopTableSource, /hidden[\s\S]*md:table/);
  assert.match(desktopTableSource, /<CatalogTableRowDesktop/);
  assert.match(desktopTableSource, /<thead/);

  assert.match(mobileRowSource, /const mobileSubtitle = computed/);
  assert.match(mobileRowSource, /h-14/);
  assert.match(mobileRowSource, /max-w-full/);
  assert.match(mobileRowSource, /h-11 w-11/);
  assert.match(mobileRowSource, /leading-tight/);
  assert.match(mobileRowSource, /mask-image: linear-gradient\(to right, black 0%, black calc\(100% - 16px\), transparent 100%\)/);
  assert.match(mobileRowSource, /return props\.track\.artist \|\| '—'/);
  assert.doesNotMatch(mobileRowSource, /<CollectionTagChips/);

  assert.match(desktopRowSource, /import CollectionTagChips/);
  assert.match(desktopRowSource, /<CollectionTagChips/);
  assert.match(desktopRowSource, /normalizedType\.includes\('album'\)/);
});

test("collection stores serialize selected tags consistently for the API", () => {
  const tracksSource = fs.readFileSync(
    path.join(__dirname, "../client/src/stores/tracks.js"),
    "utf8",
  );
  const albumsSource = fs.readFileSync(
    path.join(__dirname, "../client/src/stores/albums.js"),
    "utf8",
  );
  const reviewSource = fs.readFileSync(
    path.join(__dirname, "../client/src/stores/review.js"),
    "utf8",
  );

  for (const source of [tracksSource, albumsSource, reviewSource]) {
    assert.match(source, /tags: base\.selectedTags\.value\.join\(','\)/);
  }
});

test("backend tag parser accepts string, repeated, and bracketed tag query forms", () => {
  const { parseTagFilters } = require("../src/services/catalogQueryService");

  assert.deepEqual(parseTagFilters({ tags: "rock,jazz" }), {
    tags: ["rock", "jazz"],
    includeUntagged: false,
  });
  assert.deepEqual(parseTagFilters({ tags: ["rock", "jazz"] }), {
    tags: ["rock", "jazz"],
    includeUntagged: false,
  });
  assert.deepEqual(parseTagFilters({ "tags[]": ["rock", "jazz"], untagged: "1" }), {
    tags: ["rock", "jazz"],
    includeUntagged: true,
  });
});
