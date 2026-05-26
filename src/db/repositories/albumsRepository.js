/**
 * Repository for the working albums collection.
 *
 * Album-specific persistence rules live here so controllers and services can
 * stay focused on HTTP and orchestration behavior.
 */

const BaseRepository = require("../baseRepository.js");
const { Album } = require("../../models.js");

class AlbumsRepository extends BaseRepository {
  constructor() {
    super(Album);
  }

  /**
   * Return every album as plain JSON documents for catalog views.
   */
  async listAll() {
    return this.find({}, { lean: true });
  }

  /**
   * Return one album by id as a plain object.
   */
  async findByIdLean(id) {
    return this.findById(id, { lean: true });
  }

  /**
   * Return one album by url as a plain object.
   */
  async findByUrl(url) {
    return this.findOne({ url }, { lean: true });
  }

  /**
   * Create one imported Spotify album with the standard repository path.
   *
   * Keeping Spotify writes inside the repository avoids leaking raw model
   * access into controllers and import orchestration services.
   */
  async createImportedAlbum(data) {
    return this.create(data);
  }

  /**
   * Update one album with validators enabled and return the fresh document.
   */
  async updateAlbumById(id, data) {
    return this.model.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    }).exec();
  }

  /**
   * Delete one album by id.
   */
  async deleteAlbumById(id) {
    return this.deleteById(id);
  }

  /**
   * Return tag-only slices for the shared tag list endpoint.
   */
  async listTagArrays() {
    return this.model.find({}, { tags: 1 }).lean().exec();
  }

  /**
   * Find all albums assigned to one Discord forum channel.
   */
  async findIdsByDiscordChannel(channelId) {
    return this.model.find({ discordChannelId: channelId })
      .select({ _id: 1 })
      .lean()
      .exec();
  }

  /**
   * Clear Discord metadata for one album document.
   */
  async clearDiscordMetadataById(id, resetPayload) {
    return this.model.updateOne({ _id: id }, { $set: resetPayload }).exec();
  }

  /**
   * Clear Discord metadata for every album linked to one thread id.
   */
  async clearDiscordMetadataByThreadId(threadId, resetPayload) {
    return this.model.updateMany({ discordThreadId: threadId }, { $set: resetPayload }).exec();
  }
}

module.exports = {
  AlbumsRepository,
};
