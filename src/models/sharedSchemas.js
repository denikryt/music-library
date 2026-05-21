/**
 * Shared Mongoose schema fragments for music-domain collections.
 *
 * Tracks and review items intentionally share the same normalized editable
 * shape. Keeping that shape in one module avoids silent drift between the
 * working collection and the review queue.
 */

/**
 * Build the normalized shared music fields used by tracks and review items.
 */
function createNormalizedTrackShape() {
  return {
    url: { type: String, required: true },
    thumbnail: { type: String, required: true },
    type: { type: String, required: true },
    name: { type: String, default: "Unknown" },
    artist: { type: String, default: "Unknown" },
    album_name: { type: String, default: "Unknown" },
    album_url: { type: String, default: "Unknown" },
    tags: { type: [String], default: [] },
    added_at: { type: Date, default: null },
    lyrics: { type: String, default: "" },
    lyrics_source: { type: String, default: "" },
    notes: { type: String, default: "" },
    published: { type: Boolean, default: false },
    discordChannelId: { type: String, default: "" },
    discordThreadId: { type: String, default: "" },
    discordThreadUrl: { type: String, default: "" },
    source: { type: String, default: "" },
  };
}

module.exports = {
  createNormalizedTrackShape,
};
