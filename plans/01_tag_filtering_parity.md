# Tag Filtering Parity Across Gallery and List Views

## Problem / Goal

Tag filtering works consistently in gallery view but does not work correctly in list view. The current list implementation bypasses the shared collection registry for tag clicks and writes directly to specific stores. That creates incorrect behavior for album rows, weaker behavior for review and track rows, and inconsistent user semantics between views.

The goal is to make tag filtering a single collection-level behavior shared by gallery and list views:

- Tracks, albums, and review items must use the active collection store for tag state.
- Gallery and list tag clicks must use the same toggle semantics.
- Repeated tag clicks must remove the tag from the active filter.
- Multiple distinct tag clicks must accumulate selected tags.
- Any tag-filter change must reset the active collection page to `1` before refetching.
- Active tag chips must render with selected-state styling in both views.
- Track-only `includeUntagged` behavior must not leak into albums or review.

## Expected Behavior

### Gallery view

Gallery view should keep its current observable behavior:

- Clicking a tag chip toggles that tag in the active collection store.
- Clicking a second distinct tag adds it to the existing selected tag filters.
- Clicking an already selected tag removes it.
- Pagination resets to page `1` after a tag change.
- The active collection is fetched again.
- Selected tags are visibly highlighted on cards.

### List view

List view should match gallery behavior:

- Clicking a row tag chip toggles the tag in the active collection store.
- Track list rows mutate only `tracksStore.selectedTags`.
- Album list rows mutate only `albumsStore.selectedTags`.
- Review list rows mutate only `reviewStore.selectedTags`.
- Multi-tag selection and repeated-click removal match gallery behavior.
- Pagination resets to page `1` on the active store.
- The active collection fetch method is called through the collection registry.
- Selected row tags use the same selected visual state as gallery cards.

### Track list filter popover

The existing filter popover currently belongs only to track list view. The first implementation should preserve that scope unless explicitly expanded later:

- The popover remains visible only for `type === 'track'`.
- The `Without tags` option remains track-only because only `tracksStore` currently owns `includeUntagged` client state.
- Popover actions must continue to reset `tracksStore.page` to `1` and refetch tracks.
- Row tag clicks must not depend on the popover implementation.

## Architecture

The project already has the correct abstraction boundary in `client/src/catalog/collectionRegistry.js`. The fix should move list-row tag clicks onto the same runtime contract that gallery uses.

The intended flow is:

1. User clicks a tag chip in gallery or list view.
2. The active view calls `collectionEntry.value.toggleTag(tag)`.
3. The collection registry delegates to the correct store:
   - `tracksStore.toggleSelectedTag(tag)`
   - `albumsStore.toggleSelectedTag(tag)`
   - `reviewStore.toggleSelectedTag(tag)`
4. The view calls `collectionEntry.value.resetPage()`.
5. The view calls `collectionEntry.value.fetch()`.
6. The store sends its current `selectedTags` to the API.
7. The backend applies generic tag-filter behavior with `parseTagFilters()` and `applyTagFiltersToItems()`.

This is generic collection behavior, not vendor-specific behavior. It applies to local catalog items and review queue items regardless of Discord, YouTube, Spotify, or any other source platform metadata.

## Touched Files

client/src/views/GalleryView.vue
client/src/views/TableView.vue
client/src/components/tracks/TrackRow.vue
client/src/catalog/collectionRegistry.js
client/src/stores/tracks.js
client/src/stores/albums.js
client/src/stores/review.js
client/src/utils/galleryTagFilter.js
package.json

## New Files

test/table-tag-filter.test.js

## Implementation Steps

1. Add regression tests before changing implementation.

   Add `test/table-tag-filter.test.js` with runtime-style tests for the shared tag filtering contract. The tests should exercise behavior as user actions against a defined state rather than testing isolated object mutations only.

   Required scenarios:

   - Album list tag click toggles `albumsStore.selectedTags`, resets `albumsStore.page`, calls album fetch, and does not mutate `tracksStore.selectedTags`.
   - Review list tag click toggles `reviewStore.selectedTags`, resets `reviewStore.page`, calls review fetch, and does not mutate `tracksStore.selectedTags`.
   - Track list tag click toggles `tracksStore.selectedTags`, resets `tracksStore.page`, calls track fetch, and clears `tracksStore.includeUntagged` if tag-click semantics require explicit tags to replace the untagged-only filter.
   - Repeated click on the same list tag removes that tag.
   - Clicking two distinct list tags accumulates both tags.
   - Gallery and list tag-click handlers use the same collection registry behavior and therefore produce the same store transitions.

2. Make the collection registry the only tag-click path for list view.

   In `client/src/views/TableView.vue`, replace the current `onFilterTag(tag)` branch:

   - remove direct writes to `reviewStore.selectedTags`;
   - remove the fallback that writes album tag clicks into `tracksStore`;
   - add a collection-aware `onToggleTag(tag)` handler;
   - call `collectionEntry.value.toggleTag(tag)`;
   - call `collectionEntry.value.resetPage()`;
   - call `fetch()`.

   For tracks, explicitly clear `tracksStore.includeUntagged` when the user chooses a concrete tag through a row chip. This preserves a clear contract: row chip clicks mean explicit tag filtering, while the popover owns the special `Without tags` option.

3. Pass active selected tags into list rows.

   In `client/src/views/TableView.vue`, pass `store.selectedTags` to each `TrackRow`:

   - `:selected-tags="store.selectedTags"`
   - rename the emitted row event from `filter-tag` to `toggle-tag`.

   Keep `:collection="props.type"` so row navigation and actions remain collection-aware.

4. Update `TrackRow.vue` to behave like gallery tag chips.

   In `client/src/components/tracks/TrackRow.vue`:

   - add a `selectedTags` prop with an empty-array default;
   - import `galleryTagStyle` and `isGalleryTagSelected` from `client/src/utils/galleryTagFilter.js`;
   - compute tag styles from `props.track.tags` and `props.selectedTags`;
   - emit `toggle-tag` instead of `filter-tag`;
   - use `type="button"` on tag buttons;
   - preserve row-level navigation/edit/delete behavior;
   - add comments/docstrings around the selected-state style calculation and event emission because tag filtering is user-visible state coordination.

5. Optionally simplify gallery handlers after tests pass.

   `GalleryView.vue` currently has three handlers with identical behavior:

   - `onToggleTrackTag()`
   - `onToggleAlbumTag()`
   - `onToggleReviewTag()`

   After list tests pass, replace these with one `onToggleTag(tag)` handler that uses the same collection registry path. This is a refactor, not a behavior change. Keep comments explaining that gallery and list intentionally share the same collection-level tag toggle contract.

6. Keep the track filter popover separate for now.

   Do not expand the popover to albums/review in the same patch unless tests are added for that behavior. The current bug is row-chip parity, not full popover parity.

   If the popover is later generalized, create a separate component such as `client/src/components/tags/TagFilterPopover.vue` and give it explicit props for:

   - available tags;
   - selected tags;
   - whether `includeUntagged` is supported;
   - apply and clear callbacks.

7. Normalize API tag parameter shape only if needed.

   The backend already accepts both array and comma-separated `tags` query values. Tracks currently send `selectedTags.join(',')`, while albums and review send the array directly. Do not change this in the first bug-fix patch unless tests expose a concrete issue.

   A later cleanup can standardize all client stores to send comma-separated tags, but that is compatibility cleanup rather than the primary list-view fix.

8. Add the new test file to `package.json`.

   Add `test/table-tag-filter.test.js` to `npm run test:unit` so the regression suite always covers list-view tag behavior.

9. Run targeted tests.

   Run:

   - `npm run test:unit`
   - `node --test test/gallery-tag-filter.test.js test/table-tag-filter.test.js`

   If implementation touches API request shape or backend filtering, also run:

   - `npm run test:db`

10. Refactor only after green tests.

   After tests pass, remove duplicated tag-toggle code where it is safe and keep behavior comments short but explicit. Do not leave a second hand-written tag-filter path in list view.

## Tests

### New tests

Create `test/table-tag-filter.test.js`.

The tests should import the client collection registry and gallery tag helper through the same ESM-loading pattern used in existing unit tests. They should use fake stores with real `toggleSelectedTag()` behavior from `toggleGalleryTagFilter()` so the tests cover the runtime contract without requiring a browser renderer.

Required assertions:

- `registry.album.toggleTag('Andean')` updates only the album selected tags.
- `registry.review.toggleTag('Queue')` updates only the review selected tags.
- `registry.track.toggleTag('Jazz')` updates only the track selected tags.
- Repeated toggles remove selected tags.
- Multiple distinct tags accumulate.
- `registry.album.resetPage()` only resets album page.
- `registry.review.resetPage()` only resets review page.
- `registry.track.resetPage()` only resets track page.
- `registry.album.fetch()` calls `fetchAlbums()`.
- `registry.review.fetch()` calls `fetchReview()`.
- `registry.track.fetch()` calls `fetchTracks('track')`.

### Existing tests to keep green

- `test/gallery-tag-filter.test.js`
- `test/runtime-structure-refactor.test.js`
- `test/item-preview.test.js`
- `test/read-only-item-layout.test.js`
- `test/auth-route-guard.test.js`
- `test/server-port.test.js`
- `test/stage3-admin-auth-integration.test.js`

### Manual verification

After automated tests pass, verify in the browser:

1. Open track gallery, click one tag, switch to track list, confirm the same tag is visibly selected.
2. In track list, click another row tag, confirm both tags are active.
3. Click an active row tag again, confirm it is removed.
4. Open album list, click an album tag, confirm album results are filtered and track filters do not change.
5. Open review list, click a review tag, confirm review results are filtered and track filters do not change.
6. Use the track list popover `Without tags`, then click a concrete row tag and confirm the UI leaves the untagged-only state.

## Regression and Blind-Spot Analysis

### Regressions this plan prevents

- Album list tag clicks mutating `tracksStore` instead of `albumsStore`.
- Review list tag clicks replacing all selected tags instead of toggling multi-select state.
- Track list row clicks behaving differently from track gallery clicks.
- Active tag styling existing in gallery but not list view.
- Page state staying on an old page after a new tag filter is applied.
- Future refactors reintroducing a second manual tag-filter path in `TableView.vue`.

### Compatibility risks

- Changing the row event name from `filter-tag` to `toggle-tag` can break callers if another component uses `TrackRow`. Search for all `TrackRow` usages before committing. At current inspection, `TableView.vue` is the relevant caller.
- Clearing `includeUntagged` on row tag click changes behavior when a user previously selected `Without tags` in the popover. This should be intentional and tested because explicit row tags and untagged-only filtering are different user actions.
- `TrackRow.vue` is used for tracks, albums, and review rows even though the name is track-specific. Avoid adding track-only assumptions to this component while fixing tags.
- Albums and review currently send `tags` as arrays while tracks send a comma-separated string. The backend supports both. Avoid changing request encoding in this patch unless necessary.
- Visual selected-state changes can affect snapshots or CSS-sensitive checks if such tests are added later. Use the existing `galleryTagStyle()` helper to minimize divergence.

### Blind spots

- The current unit test setup does not mount Vue components. It can protect the registry contract and helper behavior, but it cannot fully prove DOM event wiring in `TableView.vue` and `TrackRow.vue` unless a Vue test renderer is introduced.
- The backend applies AND semantics for multiple selected tags through `filters.tags.every(...)`. This plan preserves that behavior. If the desired UX is OR semantics, that is a separate product decision and requires backend test changes.
- The global tags list from `/api/tags` appears to merge track and album tags. The plan does not change available-tag discovery or introduce collection-scoped tag option lists.
- Review items can represent both track-like and album-like objects. The plan treats review filtering as one review-queue collection, which matches current backend behavior.

## Open Questions

1. Should the track popover remain track-only, or should albums and review also get a header-level tag filter popover?
2. When `Without tags` is active and the user clicks a concrete row tag, should the app clear `includeUntagged` or combine untagged items with selected-tag items? The proposed behavior is to clear it for clearer row-click semantics.
3. Should multiple selected tags continue to use AND semantics, or should the UI switch to OR semantics? Current backend behavior is AND and this plan preserves it.
4. Should the tags list in the list-view popover be scoped to the current collection instead of using the global `/api/tags` endpoint?
