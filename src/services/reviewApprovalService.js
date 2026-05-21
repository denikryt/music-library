/**
 * Review approval service.
 *
 * The service owns the only path that moves documents from `review` into the
 * working `tracks` or `albums` collections. Controllers stay thin and only map
 * HTTP request/response details around this orchestration.
 */

/**
 * Create one service instance over explicit review/track/album repositories.
 */
function createReviewApprovalService({
  reviewRepository,
  tracksRepository,
  albumsRepository,
}) {
  /**
   * Convert one review queue document into a target-collection payload.
   */
  function buildApprovedItemPayload(reviewDoc, targetType) {
    const sourceDoc = typeof reviewDoc?.toObject === "function"
      ? reviewDoc.toObject()
      : { ...(reviewDoc || {}) };

    delete sourceDoc._id;
    delete sourceDoc.__v;
    delete sourceDoc.review_required;
    delete sourceDoc.review_status;
    delete sourceDoc.review_notes;

    return {
      ...sourceDoc,
      type: targetType,
      review_required: undefined,
      review_status: undefined,
      review_notes: undefined,
    };
  }

  /**
   * Approve one review item into either tracks or albums.
   */
  async function approveReviewItem({ id, targetType }) {
    const reviewDoc = await reviewRepository.findReviewDocumentById(id);
    if (!reviewDoc) {
      return { status: "missing" };
    }

    const targetRepository = targetType === "album" ? albumsRepository : tracksRepository;
    const reviewUrl = typeof reviewDoc.url === "string" ? reviewDoc.url.trim() : "";

    if (reviewUrl) {
      const duplicate = await targetRepository.findByUrl(reviewUrl);
      if (duplicate) {
        await reviewRepository.deleteReviewById(id);
        return {
          status: "duplicate-removed",
          targetType,
          duplicateId: String(duplicate._id),
        };
      }
    }

    const payload = buildApprovedItemPayload(reviewDoc, targetType);
    const created = await targetRepository.create(payload);
    await reviewRepository.deleteReviewById(id);

    return {
      status: "approved",
      targetType,
      createdId: String(created._id),
    };
  }

  return {
    approveReviewItem,
    buildApprovedItemPayload,
  };
}

module.exports = {
  createReviewApprovalService,
};
