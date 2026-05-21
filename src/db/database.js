/**
 * Thin database facade over explicit repositories.
 *
 * Legacy tests and migration helpers still import this class, but runtime HTTP
 * handlers now call repositories directly. The facade remains only as a narrow
 * compatibility layer over the explicit persistence boundaries.
 */

const mongoConnection = require("./mongoConnection.js");
const { TracksRepository } = require("./repositories/tracksRepository.js");
const { AlbumsRepository } = require("./repositories/albumsRepository.js");
const { ReviewRepository } = require("./repositories/reviewRepository.js");
const { Track, Album, Review } = require("../models.js");

const tracksRepository = new TracksRepository();
const albumsRepository = new AlbumsRepository();
const reviewRepository = new ReviewRepository();

class DataBase {
  constructor(dbName) {
    this.connection = mongoConnection;
    this.dbName = dbName;
    this.trackModel = Track;
    this.albumModel = Album;
    this.reviewModel = Review;
  }

  /**
   * Ensure the shared Mongoose connection is available.
   */
  async connect() {
    return this.connection.connect(this.dbName);
  }

  /**
   * Close the shared Mongoose connection.
   */
  async close() {
    return this.connection.close();
  }

  /**
   * Check whether one track URL already exists.
   */
  async checkTrackExists(url) {
    try {
      return await tracksRepository.findByUrl(url);
    } catch (error) {
      console.error(error);
      throw new Error("Failed to check track existence");
    }
  }

  /**
   * Create one track when it does not already exist.
   */
  async createNewTrack(data) {
    try {
      const exists = await this.checkTrackExists(data.url);
      if (exists) {
        return { created: false, doc: exists };
      }

      const document = await tracksRepository.create(data);
      return { created: true, doc: document };
    } catch (error) {
      console.error(error);
      throw error;
    }
  }

  /**
   * Return the full tracks collection as plain objects.
   */
  async getAllTracks() {
    try {
      return tracksRepository.listAll();
    } catch (error) {
      console.error(error);
      throw new Error("Failed to fetch tracks");
    }
  }

  /**
   * Return the full albums collection as plain objects.
   */
  async getAllAlbums() {
    try {
      return albumsRepository.listAll();
    } catch (error) {
      console.error(error);
      throw new Error("Failed to fetch albums");
    }
  }

  /**
   * Return the full review queue as plain objects.
   */
  async getAllReview() {
    try {
      return reviewRepository.listAll();
    } catch (error) {
      console.error(error);
      throw new Error("Failed to fetch review items");
    }
  }

  /**
   * Return one review item by id as a plain object.
   */
  async findReviewById(id) {
    try {
      return reviewRepository.findByIdLean(id);
    } catch (error) {
      console.error(error);
      throw new Error("Failed to find review document by ID");
    }
  }

  /**
   * Return one document by id across the three music collections.
   *
   * The method survives only for compatibility callers outside the main runtime
   * path. Explicit HTTP routes should prefer collection-aware repositories.
   */
  async findById(id) {
    try {
      let document = await tracksRepository.findByIdLean(id);
      if (document) return document;
      document = await albumsRepository.findByIdLean(id);
      if (document) return document;
      return reviewRepository.findByIdLean(id);
    } catch (error) {
      console.error(error);
      throw new Error("Failed to find document by ID");
    }
  }

  /**
   * Update one document across the three music collections.
   *
   * This compatibility method mirrors the old behavior for tests and scripts,
   * while runtime controllers now use explicit collection-specific writes.
   */
  async updateById(id, data) {
    const operations = [
      { name: "track", update: () => tracksRepository.updateTrackById(id, data) },
      { name: "album", update: () => albumsRepository.updateAlbumById(id, data) },
      { name: "review", update: () => reviewRepository.updateReviewById(id, data) },
    ];

    for (const operation of operations) {
      try {
        const updatedDoc = await operation.update();
        if (updatedDoc) {
          return { updatedDoc, updatedType: operation.name };
        }
      } catch (error) {
        console.warn(`Failed to update ${operation.name} model for id ${id}:`, error.message);
      }
    }

    throw new Error(`Document with id ${id} not found in any collection.`);
  }

  /**
   * Update one review item only.
   */
  async updateReviewById(id, data) {
    try {
      return reviewRepository.updateReviewById(id, data);
    } catch (error) {
      console.error(error);
      throw new Error("Failed to update review document");
    }
  }
}

module.exports = DataBase;
