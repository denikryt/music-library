/**
 * Central Mongoose model registry for the application.
 *
 * The module is written to be safe under repeated requires during tests.
 * Reusing `mongoose.models` avoids OverwriteModelError when the test runner
 * clears and reloads modules between scenarios.
 */

const { model, mongoose } = require("mongoose");
const config = require("../config.js");

const trackCollection = config.MONGODB_COLLECTION_TRACKS_SPOTIFY;
const albumCollection = config.MONGODB_COLLECTION_ALBUMS;
const userCollection = config.MONGODB_COLLECTION_USERS;

/**
 * Track documents are stored in the current working tracks collection.
 * The schema mirrors the existing application fields so auth work does not
 * reshape the music data model.
 */
const trackSchema = new mongoose.Schema({
  url: { type: String, required: true },
  thumbnail: { type: String, required: true },
  type: { type: String, required: true },
  name: { type: String, default: "Unknown" },
  artist: { type: String, default: "Unknown" },
  album_name: { type: String, default: "Unknown" },
  album_url: { type: String, default: "Unknown" },
  tags: { type: Array, default: [] },
  added_at: { type: Date, default: null },
  lyrics: { type: String, default: "" },
  lyrics_source: { type: String, default: "" },
  notes: { type: String, default: "" },
  published: { type: Boolean, default: false },
  discordChannelId: { type: String, default: "" },
  discordThreadId: { type: String, default: "" },
  discordThreadUrl: { type: String, default: "" },
}, { collection: trackCollection });

/**
 * Album documents keep the existing read/write shape used by the UI.
 */
const albumSchema = new mongoose.Schema({
  url: { type: String, required: true },
  thumbnail: { type: String, required: true },
  type: { type: String, required: true },
  name: { type: String, default: "Unknown" },
  artist: { type: String, default: "Unknown" },
  tags: { type: Array, default: [] },
  added_at: { type: Date, default: null },
  notes: { type: String, default: "" },
  published: { type: Boolean, default: false },
  discordChannelId: { type: String, default: "" },
  discordThreadId: { type: String, default: "" },
  discordThreadUrl: { type: String, default: "" },
}, { collection: albumCollection });

/**
 * User documents back the admin-only auth layer.
 * The plan only needs one active admin for now, but `role` is retained so the
 * schema can grow without another migration.
 */
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, required: true, default: "admin" },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  lastLoginAt: { type: Date, default: null },
}, { collection: userCollection });

const Track = mongoose.models.Track || model("Track", trackSchema);
const Album = mongoose.models.Album || model("Album", albumSchema);
const User = mongoose.models.User || model("User", userSchema);

module.exports = {
  Track,
  Album,
  User,
};
