/**
 * Review HTTP controller.
 *
 * Review endpoints stay explicit so queue edits and approvals never masquerade
 * as generic catalog mutations.
 */

const mongoose = require("mongoose");
const { ReviewRepository } = require("../db/repositories/reviewRepository.js");
const { tracksRepository, albumsRepository } = require("./catalogController.js");
const {
  applyTagFiltersToItems,
  buildCollectionApiResponse,
  normalizeMutableItemPayload,
  parseTagFilters,
} = require("../services/catalogQueryService.js");
const { createReviewApprovalService } = require("../services/reviewApprovalService.js");

const reviewRepository = new ReviewRepository();
const reviewApprovalService = createReviewApprovalService({
  reviewRepository,
  tracksRepository,
  albumsRepository,
});

/**
 * Validate one Mongo id string before repository access.
 */
function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

const reviewController = {
  /**
   * Return the review queue with shared tag-filter and pagination semantics.
   */
  async getReview(req, res) {
    try {
      const { sort = "desc" } = req.query;
      const filters = parseTagFilters(req.query);
      const items = applyTagFiltersToItems(await reviewRepository.listAll(), filters);

      return res.json(buildCollectionApiResponse({
        query: req.query,
        items,
        key: "review",
        sort,
      }));
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Return one explicit review item.
   */
  async getReviewById(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const document = await reviewRepository.findByIdLean(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(document);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Persist one explicit review edit.
   */
  async updateReview(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const updatedDocument = await reviewRepository.updateReviewById(
        req.params.id,
        normalizeMutableItemPayload(req.body),
      );
      if (!updatedDocument) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(updatedDocument);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Approve one review item into tracks.
   */
  async approveReviewAsTrack(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const result = await reviewApprovalService.approveReviewItem({
        id: req.params.id,
        targetType: "track",
      });
      if (result.status === "missing") {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(result);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Approve one review item into albums.
   */
  async approveReviewAsAlbum(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const result = await reviewApprovalService.approveReviewItem({
        id: req.params.id,
        targetType: "album",
      });
      if (result.status === "missing") {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(result);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },
};

module.exports = {
  reviewController,
  reviewRepository,
};
