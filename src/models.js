/**
 * Central Mongoose model registry for the application.
 *
 * The module is written to be safe under repeated requires during tests.
 * Reusing `mongoose.models` avoids OverwriteModelError when the test runner
 * clears and reloads modules between scenarios.
 */

const { model, mongoose } = require("mongoose");
const config = require("../config.js");
const { createNormalizedTrackShape } = require("./models/sharedSchemas.js");
const { User } = require("./auth/userModel.js");

const trackCollection = config.MONGODB_COLLECTION_TRACKS;
const albumCollection = config.MONGODB_COLLECTION_ALBUMS;
const reviewCollection = config.MONGODB_COLLECTION_REVIEW;

/**
 * Track documents are stored in the current working tracks collection.
 * The schema mirrors the normalized working shape that the application edits.
 */
const trackSchema = new mongoose.Schema(createNormalizedTrackShape(), { collection: trackCollection });

/**
 * Album documents keep the existing read/write shape used by the UI.
 */
const albumSchema = new mongoose.Schema({
  url: { type: String, required: true },
  thumbnail: { type: String, required: true },
  type: { type: String, required: true },
  name: { type: String, default: "Unknown" },
  artist: { type: String, default: "Unknown" },
  tags: { type: [String], default: [] },
  added_at: { type: Date, default: null },
  notes: { type: String, default: "" },
  published: { type: Boolean, default: false },
  discordChannelId: { type: String, default: "" },
  discordThreadId: { type: String, default: "" },
  discordThreadUrl: { type: String, default: "" },
  source: { type: String, default: "" },
}, { collection: albumCollection });

/**
 * Review documents keep the normalized music shape plus queue-specific fields.
 *
 * Stage 1 intentionally avoids a separate legacy schema so future review UI can
 * reuse the current edit/detail components without field translation.
 */
const reviewSchema = new mongoose.Schema({
  ...createNormalizedTrackShape(),
  review_required: { type: Boolean, default: true },
  review_status: { type: String, default: "pending" },
  review_notes: { type: String, default: "" },
}, { collection: reviewCollection });

const Track = mongoose.models.Track || model("Track", trackSchema);
const Album = mongoose.models.Album || model("Album", albumSchema);
const Review = mongoose.models.Review || model("Review", reviewSchema);

module.exports = {
  Track,
  Album,
  Review,
  User,
};
