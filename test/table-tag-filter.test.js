/**
 * Runtime-style state tests for table/list tag filtering.
 *
 * List rows must use the same collection registry contract as gallery cards:
 * clicked tags toggle inside the active collection store, pagination resets on
 * the same store, and the active collection fetch path is used after changes.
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

test("album table tag clicks mutate only album filter state and fetch albums", async () => {
  const { registry, tracksStore, albumsStore, reviewStore } = await createRegistryHarness();

  registry.album.toggleTag("Andean");
  registry.album.resetPage();
  registry.album.fetch();

  assert.deepEqual(albumsStore.selectedTags, ["Andean"]);
  assert.equal(albumsStore.page, 1);
  assert.deepEqual(albumsStore.fetchCalls, [["albums"]]);
  assert.deepEqual(tracksStore.selectedTags, []);
  assert.deepEqual(reviewStore.selectedTags, []);
});

test("review table tag clicks mutate only review filter state and fetch review", async () => {
  const { registry, tracksStore, albumsStore, reviewStore } = await createRegistryHarness();

  registry.review.toggleTag("Queue");
  registry.review.resetPage();
  registry.review.fetch();

  assert.deepEqual(reviewStore.selectedTags, ["Queue"]);
  assert.equal(reviewStore.page, 1);
  assert.deepEqual(reviewStore.fetchCalls, [["review"]]);
  assert.deepEqual(tracksStore.selectedTags, []);
  assert.deepEqual(albumsStore.selectedTags, []);
});

test("track table tag clicks mutate only track filter state and fetch tracks", async () => {
  const { registry, tracksStore, albumsStore, reviewStore } = await createRegistryHarness();

  registry.track.toggleTag("Jazz");
  registry.track.resetPage();
  registry.track.fetch();

  assert.deepEqual(tracksStore.selectedTags, ["Jazz"]);
  assert.equal(tracksStore.page, 1);
  assert.deepEqual(tracksStore.fetchCalls, [["tracks", "track"]]);
  assert.deepEqual(albumsStore.selectedTags, []);
  assert.deepEqual(reviewStore.selectedTags, []);
});

test("table tag clicks share gallery multi-select toggle semantics", async () => {
  const { registry, albumsStore } = await createRegistryHarness();

  registry.album.toggleTag("Andean");
  registry.album.toggleTag("Bolivia");
  registry.album.toggleTag("Andean");

  assert.deepEqual(albumsStore.selectedTags, ["Bolivia"]);
});

test("table view source uses collection-aware toggle events instead of manual store branches", () => {
  const tableSource = fs.readFileSync(
    path.join(__dirname, "../client/src/views/TableView.vue"),
    "utf8",
  );
  const rowSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/tracks/TrackRow.vue"),
    "utf8",
  );
  const tagChipSource = fs.readFileSync(
    path.join(__dirname, "../client/src/components/tags/TagChipList.vue"),
    "utf8",
  );

  assert.match(tableSource, /useCollectionTagFiltering/);
  assert.doesNotMatch(tableSource, /reviewStore\.selectedTags = \[tag\]/);
  assert.doesNotMatch(tableSource, /tracksStore\.selectedTags = \[tag\]/);
  assert.match(tableSource, /@toggle-tag="onToggleTag"/);
  assert.match(tableSource, /const selectedTags = computed/);
  assert.match(tableSource, /:selected-tags="selectedTags"/);
  assert.match(tableSource, /:toggle-tag-handler="onToggleTag"/);
  assert.match(rowSource, /import TagChipList/);
  assert.match(rowSource, /selectedTags:/);
  assert.match(rowSource, /defineEmits\(\['toggle-tag'\]\)/);
  assert.match(rowSource, /<TagChipList/);
  assert.match(rowSource, /toggleTagHandler:/);
  assert.match(rowSource, /function handleToggleTag/);
  assert.match(rowSource, /@toggle-tag="handleToggleTag"/);
  assert.match(tagChipSource, /galleryTagStyle/);
  assert.match(tagChipSource, /isGalleryTagSelected/);
  assert.match(tagChipSource, /@click\.prevent\.stop="toggleTag\(tag\)"/);
  assert.match(tagChipSource, /:data-selected="isSelected\(tag\) \? 'true' : 'false'"/);
});

test("gallery and table item components share the same tag chip implementation", () => {
  const componentPaths = [
    "../client/src/components/tracks/TrackCard.vue",
    "../client/src/components/albums/AlbumCard.vue",
    "../client/src/components/tracks/TrackRow.vue",
  ];

  for (const componentPath of componentPaths) {
    const source = fs.readFileSync(path.join(__dirname, componentPath), "utf8");

    assert.match(source, /import TagChipList/);
    assert.match(source, /<TagChipList/);
    assert.match(source, /@toggle-tag=/);
    assert.doesNotMatch(source, /galleryTagStyle/);
    assert.doesNotMatch(source, /isGalleryTagSelected/);
  }
});

test("collection stores serialize selected tags consistently for API requests", () => {
  const storeSources = [
    "../client/src/stores/tracks.js",
    "../client/src/stores/albums.js",
    "../client/src/stores/review.js",
  ];

  for (const storePath of storeSources) {
    const source = fs.readFileSync(path.join(__dirname, storePath), "utf8");

    assert.match(source, /tags: base\.selectedTags\.value\.join\(', '\)|tags: base\.selectedTags\.value\.join\(','\),/);
    assert.doesNotMatch(source, /tags: base\.selectedTags\.value,/, `${storePath} must not pass raw arrays to axios params`);
  }
});

test("backend tag parsing accepts comma, repeated, and bracketed axios array params", () => {
  const { parseTagFilters } = require("../src/services/catalogQueryService.js");

  assert.deepEqual(parseTagFilters({ tags: "Andean,Bolivia" }).tags, ["Andean", "Bolivia"]);
  assert.deepEqual(parseTagFilters({ tags: ["Andean", "Bolivia"] }).tags, ["Andean", "Bolivia"]);
  assert.deepEqual(parseTagFilters({ tags: ["Andean,Bolivia"] }).tags, ["Andean", "Bolivia"]);
  assert.deepEqual(parseTagFilters({ "tags[]": ["Andean", "Bolivia"] }).tags, ["Andean", "Bolivia"]);
});

test("gallery and table views use the shared tag filtering composable", () => {
  const gallerySource = fs.readFileSync(
    path.join(__dirname, "../client/src/views/GalleryView.vue"),
    "utf8",
  );
  const tableSource = fs.readFileSync(
    path.join(__dirname, "../client/src/views/TableView.vue"),
    "utf8",
  );
  const composableSource = fs.readFileSync(
    path.join(__dirname, "../client/src/composables/useCollectionTagFiltering.js"),
    "utf8",
  );

  assert.match(gallerySource, /useCollectionTagFiltering/);
  assert.match(tableSource, /useCollectionTagFiltering/);
  assert.match(composableSource, /collectionEntryRef\.value\.toggleTag\(tag\)/);
  assert.match(composableSource, /collectionEntryRef\.value\.resetPage\(\)/);
  assert.match(tableSource, /:selected-tags="selectedTags"/);
  assert.match(tableSource, /:toggle-tag-handler="onToggleTag"/);
});
