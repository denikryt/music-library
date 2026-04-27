const { Track, Album } = require("../models.js");
const mongoConnection = require("./mongoConnection");
require('dotenv').config();

class DataBase {
    constructor(dbName) {
        this.connection = mongoConnection;
        this.dbName = dbName;
        this.trackModel = Track;
        this.albumModel = Album;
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

    async findById(id) {
        // Search for a document by its ID in both collections
        try {
            let doc = await this.trackModel.findById(id).lean();
            if (doc) return doc;
            doc = await this.albumModel.findById(id).lean();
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
            // add future types here easily, e.g.:
            // { name: "artist", model: this.artistModel },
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
}

module.exports = DataBase;
