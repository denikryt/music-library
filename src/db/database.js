const TrackSchema = require("../models/track.js");
const mongoose = require("mongoose");
const path = require("path");
require('dotenv').config();

class DataBase {
    constructor(dbName) {
        this.db = null;
        this.url = process.env.MONGODB_URI;
        this.dbName = dbName;
    }

    async connect() {
        try { 
            mongoose.connect(this.url, {
                useNewUrlParser: true,
                useUnifiedTopology: true,
                dbName: this.dbName
            });
            console.log("Connected to MongoDB");
            this.db = mongoose.connection;
        } catch (error) {
            console.error("Failed to connect to MongoDB:", error);
            throw new Error("Failed to connect to database");
        }
    }

    async checkTrackExists(url, collection) {
        try {
            if (!this.db) {
                throw new Error("Database connection not established");
            }
            const track = await this.db.collection(collection).findOne({ url });
            return track;
        } catch (error) {
            console.log(error);
            throw new Error("Failed to check track existence");
        }
    }

    async createNewTrack(data) {
        try {
            const track = new TrackSchema({
                url: data.url, 
                thumbnail: data.thumbnail,
                name: data.name,
                type: data.type,
            })

            const trackExists = await this.checkTrackExists(data.url, "tracks");
            if (trackExists) {
                console.log("Track already exists");
                res.send('Track already exists')
            } else {
                await track.save();
                console.log("Track saved");
            }
        } catch (error) {
            console.log(error);
        } 
    }

    async getAllTracks(collection) {
        console.log("GET ALL TRACKS");
        try {
            if (!this.db) {
                throw new Error("Database connection not established");
            }
            console.log("Fetching tracks");
            let tracks = await TrackSchema.find({})

            tracks = tracks.map(track => {
                return {
                    url: track.url,
                    thumbnail: track.thumbnail,
                    name: track.name,
                    type: track.type
                };
            });

            return tracks;
            
        } catch (error) {
            console.log(error);
            throw new Error("Failed to fetch tracks");
        }
    }

    async dropCollection(collection) {
        try {
            if (!this.db) {
                throw new Error("Database connection not established");
            }
            await this.db.collection(collection).drop();
            console.log("Collection dropped");
        } catch (error) {
            console.log(error);
            throw new Error("Failed to drop collection");
        }
    }

    async close() {
        try {
            if (!this.db) {
                throw new Error("Database connection not established");
            }
            await this.db.close();
            console.log("Connection closed");
        } catch (error) {
            console.log(error);
            throw new Error("Failed to close connection");
        }
    }
}

module.exports = DataBase;
