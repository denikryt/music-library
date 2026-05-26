/**
 * Repository for the working tracks collection.
 *
 * The repository keeps track-specific reads and writes explicit so higher
 * layers do not need to reach into Mongoose models directly.
 */

const BaseRepository = require("../baseRepository.js");
const { Track } = require("../../models.js");

class TracksRepository extends BaseRepository {
  constructor() {
    super(Track);
  }

  /**
   * Return every track as plain JSON documents for catalog views.
   */
  async listAll() {
    return this.find({}, { lean: true });
  }

  /**
   * Return one track by id as a plain object.
   */
  async findByIdLean(id) {
    return this.findById(id, { lean: true });
  }

  /**
   * Return one track by url as a plain object.
   */
  async findByUrl(url) {
    return this.findOne({ url }, { lean: true });
  }

  /**
   * Create one imported Spotify track with the standard repository path.
   *
   * Import flows stay explicit so service code does not reach into the
   * underlying Mongoose model directly or bypass repository-level conventions.
   */
  async createImportedTrack(data) {
    return this.create(data);
  }

  /**
   * Update one track with validators enabled and return the fresh document.
   */
  async updateTrackById(id, data) {
    return this.model.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    }).exec();
  }

  /**
   * Delete one track by id.
   */
  async deleteTrackById(id) {
    return this.deleteById(id);
  }

  /**
   * Return distinct non-empty artist names for navigation.
   */
  async listArtists() {
    const artists = await this.model.distinct("artist");
    return artists.filter((artist) => artist && artist.trim()).sort();
  }

  /**
   * Return tag-only slices for the shared tag list endpoint.
   */
  async listTagArrays() {
    return this.model.find({}, { tags: 1 }).lean().exec();
  }

  /**
   * Return published track thread references for one album URL.
   */
  async findPublishedByAlbumUrl(albumUrl) {
    return this.model.find({
      album_url: albumUrl,
      discordThreadUrl: { $nin: [null, undefined, ""] },
    })
      .select({ discordThreadUrl: 1, discordThreadId: 1 })
      .sort({ name: 1 })
      .lean()
      .exec();
  }

  /**
   * Find all tracks assigned to one Discord forum channel.
   */
  async findIdsByDiscordChannel(channelId) {
    return this.model.find({ discordChannelId: channelId })
      .select({ _id: 1 })
      .lean()
      .exec();
  }

  /**
   * Clear Discord metadata for one track document.
   */
  async clearDiscordMetadataById(id, resetPayload) {
    return this.model.updateOne({ _id: id }, { $set: resetPayload }).exec();
  }

  /**
   * Clear Discord metadata for every track linked to one thread id.
   */
  async clearDiscordMetadataByThreadId(threadId, resetPayload) {
    return this.model.updateMany({ discordThreadId: threadId }, { $set: resetPayload }).exec();
  }
}

module.exports = {
  TracksRepository,
};
