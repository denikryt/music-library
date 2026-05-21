/**
 * Review-specific action composable.
 *
 * Approval stays separate from generic item mutations because review items have
 * queue semantics that tracks and albums do not share.
 */
export function useReviewActions({ reviewStore, router, savingRef, errorRef }) {
  /**
   * Approve the current review item into the working tracks collection.
   */
  async function approveAsTrack(id) {
    savingRef.value = true
    errorRef.value = null
    try {
      await reviewStore.approveAsTrack(id)
      await router.push('/review')
    } catch (e) {
      errorRef.value = e?.response?.data?.error ?? 'Failed to approve as track'
      throw e
    } finally {
      savingRef.value = false
    }
  }

  /**
   * Approve the current review item into the working albums collection.
   */
  async function approveAsAlbum(id) {
    savingRef.value = true
    errorRef.value = null
    try {
      await reviewStore.approveAsAlbum(id)
      await router.push('/review')
    } catch (e) {
      errorRef.value = e?.response?.data?.error ?? 'Failed to approve as album'
      throw e
    } finally {
      savingRef.value = false
    }
  }

  return {
    approveAsAlbum,
    approveAsTrack,
  }
}
