/**
 * Stage 1 review normalization script.
 *
 * The old YouTube collection uses legacy field names like `tag` and `album`.
 * Stage 1 must normalize every review document into the same base schema used
 * by working collections so the next runtime stage can reuse current UI paths.
 */

const config = require("../../config.js");
const mongoConnection = require("../../src/db/mongoConnection.js");

/**
 * Normalize arbitrary tag-like input into the shared `tags: string[]` shape.
 */
function normalizeTags(value) {
  if (Array.isArray(value)) {
    return value
      .map(tag => String(tag || "").trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    const normalized = value.trim();
    return normalized ? [normalized] : [];
  }

  return [];
}

/**
 * Normalize one review document into the shared post-migration schema.
 *
 * Existing normalized fields win over legacy fields so the migration never
 * discards more accurate data that might already be present on a document.
 */
function normalizeReviewDocument(document) {
  const normalizedDocument = { ...(document || {}) };
  const normalizedTags = normalizeTags(
    Array.isArray(normalizedDocument.tags) && normalizedDocument.tags.length
      ? normalizedDocument.tags
      : normalizedDocument.tag,
  );
  const normalizedAlbumName = typeof normalizedDocument.album_name === "string" && normalizedDocument.album_name.trim()
    ? normalizedDocument.album_name.trim()
    : (typeof normalizedDocument.album === "string" ? normalizedDocument.album.trim() : "");

  normalizedDocument.tags = normalizedTags;
  normalizedDocument.album_name = normalizedAlbumName;
  normalizedDocument.source = normalizedDocument.source || "youtube";
  normalizedDocument.review_required = true;
  normalizedDocument.review_status = normalizedDocument.review_status || "pending";
  normalizedDocument.review_notes = typeof normalizedDocument.review_notes === "string"
    ? normalizedDocument.review_notes
    : "";

  delete normalizedDocument.tag;
  delete normalizedDocument.album;

  return normalizedDocument;
}

/**
 * Apply schema normalization to every document in the review collection.
 */
async function runNormalizeReviewSchema() {
  const connection = await mongoConnection.connect(config.MONGO_DB_NAME);
  const reviewCollection = connection.collection(config.MONGODB_COLLECTION_REVIEW);
  const documents = await reviewCollection.find({}).toArray();

  for (const document of documents) {
    const normalizedDocument = normalizeReviewDocument(document);
    delete normalizedDocument._id;

    await reviewCollection.updateOne(
      { _id: document._id },
      { $set: normalizedDocument, $unset: { tag: "", album: "" } },
    );
  }
}

if (require.main === module) {
  runNormalizeReviewSchema()
    .then(() => {
      console.log("Review schema normalization completed.");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Review schema normalization failed:", error);
      process.exit(1);
    });
}

module.exports = {
  normalizeReviewDocument,
  normalizeTags,
  runNormalizeReviewSchema,
};
