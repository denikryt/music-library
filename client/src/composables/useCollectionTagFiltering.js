/**
 * Shared collection tag-filter orchestration for gallery and table views.
 *
 * Visual layouts stay free to render cards or rows, while this composable owns
 * the invariant that a clicked tag toggles the active collection filter, resets
 * pagination, clears track-only untagged state when needed, and reloads the
 * active collection through the same registry entry.
 */
export function useCollectionTagFiltering({ collectionEntryRef, isTrackRef, tracksStore, fetch }) {
  /**
   * Toggle one visible tag chip using the active collection registry entry.
   *
   * The handler intentionally contains no layout-specific assumptions: gallery
   * cards and table rows call this same function so selected state and reload
   * behavior cannot drift between views.
   */
  function onToggleTag(tag) {
    collectionEntryRef.value.toggleTag(tag)
    collectionEntryRef.value.resetPage()

    // Selecting a concrete track tag replaces the special untagged-only mode.
    if (isTrackRef?.value && tracksStore) {
      tracksStore.includeUntagged = false
    }

    return fetch()
  }

  return { onToggleTag }
}
