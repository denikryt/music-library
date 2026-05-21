const { Track, Album, Review } = require("../models.js");
const mongoConnection = require("./mongoConnection");
require('dotenv').config();

/**
 * Thin database facade for the current collections used by the application.
 *
 * Stage 1 adds `review` as a first-class collection so shared helpers can find
 * and update pending items without callers hardcoding collection-specific logic.
 */
class DataBase {
    constructor(dbName) {
        this.connection = mongoConnection;
        this.dbName = dbName;
        this.trackModel = Track;
        this.albumModel = Album;
        this.reviewModel = Review;
        this.trackCollection = this.trackModel;
    }

    async connect() {
        return this.connection.connect(this.dbName);
    }
    
    async close() {
        return this.connection.close();
    }

    async checkTrackExists(url) {
        try {
            return await this.trackCollection.findOne({ url });
        } catch (error) {
            console.error(error);
            throw new Error("Failed to check track existence");
        }
    }

    async createNewTrack(data) {
        try {
            const exists = await this.checkTrackExists(data.url);
            if (exists) {
                // keep behavior simple: return existing
                return { created: false, doc: exists };
            }
            const doc = await this.trackCollection.create(data);
            return { created: true, doc };
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getAllTracks() {
        try {
            const tracks = await this.trackModel.find({}).lean();
            return tracks;
        } catch (error) {
            console.error(error);
            throw new Error("Failed to fetch tracks");
        }
    }

    async getAllAlbums() {
        try {
            const albums = await this.albumModel.find({}).lean();
            return albums;
        } catch (error) {
            console.error(error);
            throw new Error("Failed to fetch albums");
        }
    }

    async getAllReview() {
        try {
            const reviewItems = await this.reviewModel.find({}).lean();
            return reviewItems;
        } catch (error) {
            console.error(error);
            throw new Error("Failed to fetch review items");
        }
    }

    /**
     * Load one review document from the dedicated review queue only.
     *
     * Review handlers must not rely on cross-collection fallback lookups when
     * they need to preserve explicit collection context.
     */
    async findReviewById(id) {
        try {
            return await this.reviewModel.findById(id).lean();
        } catch (error) {
            console.error(error);
            throw new Error("Failed to find review document by ID");
        }
    }

    async findById(id) {
        // Search for a document by its ID in the working collections, including
        // review, so callers can stay collection-agnostic.
        try {
            let doc = await this.trackModel.findById(id).lean();
            if (doc) return doc;
            doc = await this.albumModel.findById(id).lean();
            if (doc) return doc;
            doc = await this.reviewModel.findById(id).lean();
            return doc;
        } catch (error) {
            console.error(error);
            throw new Error("Failed to find document by ID");
        }
    }

    async updateById(id, data) {
        const models = [
            { name: "track", model: this.trackModel },
            { name: "album", model: this.albumModel },
            { name: "review", model: this.reviewModel },
        ];

        let updatedDoc = null;
        let updatedType = null;

        for (const { name, model } of models) {
            try {
            const result = await model.findByIdAndUpdate(id, data, {
                new: true,
                runValidators: true,
            });

            if (result) {
                updatedDoc = result;
                updatedType = name;
                break;
            }
            } catch (err) {
            console.warn(`Failed to update ${name} model for id ${id}:`, err.message);
            }
        }

        if (!updatedDoc) {
            throw new Error(`Document with id ${id} not found in any collection.`);
        }

        return { updatedDoc, updatedType };
    }

    /**
     * Update one review document without touching tracks or albums.
     *
     * Stage 2 introduces collection-specific review editing, so this helper
     * keeps review writes explicit and easy to audit.
     */
    async updateReviewById(id, data) {
        try {
            return await this.reviewModel.findByIdAndUpdate(id, data, {
                new: true,
                runValidators: true,
            });
        } catch (error) {
            console.error(error);
            throw new Error("Failed to update review document");
        }
    }
}

module.exports = DataBase;
