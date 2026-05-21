/**
 * Repository for the review queue collection.
 *
 * Review persistence stays separate from the working collections so approval
 * and edit flows preserve explicit queue semantics.
 */

const BaseRepository = require("../baseRepository.js");
const { Review } = require("../../models.js");

class ReviewRepository extends BaseRepository {
  constructor() {
    super(Review);
  }

  /**
   * Return every review item as plain JSON documents for queue views.
   */
  async listAll() {
    return this.find({}, { lean: true });
  }

  /**
   * Return one review item by id as a plain object.
   */
  async findByIdLean(id) {
    return this.findById(id, { lean: true });
  }

  /**
   * Return the live review document for approve orchestration.
   */
  async findReviewDocumentById(id) {
    return this.model.findById(id).exec();
  }

  /**
   * Update one review item with validators enabled and return the fresh document.
   */
  async updateReviewById(id, data) {
    return this.model.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    }).exec();
  }

  /**
   * Delete one review item by id.
   */
  async deleteReviewById(id) {
    return this.deleteById(id);
  }
}

module.exports = {
  ReviewRepository,
};
