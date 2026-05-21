/**
 * Stage 1 collection audit script.
 *
 * Operators need one factual snapshot before and after the migration. The
 * script reports collection sizes, type breakdown, and legacy-field presence
 * without mutating the database.
 */

const config = require("../../config.js");
const mongoConnection = require("../../src/db/mongoConnection.js");

const stage1TracksSpotifyCollection = process.env.MONGODB_COLLECTION_TRACKS_SPOTIFY;

/**
 * Build one audit record for a single collection.
 */
async function auditCollection(collection) {
  const total = await collection.countDocuments();
  const trackCount = await collection.countDocuments({ type: "track" });
  const albumCount = await collection.countDocuments({ type: "album" });
  const taggedCount = await collection.countDocuments({ tags: { $exists: true, $ne: [] } });
  const legacyTagCount = await collection.countDocuments({ tag: { $exists: true } });
  const legacyAlbumCount = await collection.countDocuments({ album: { $exists: true } });

  return {
    name: collection.collectionName,
    total,
    trackCount,
    albumCount,
    taggedCount,
    legacyTagCount,
    legacyAlbumCount,
  };
}

/**
 * Run the stage 1 audit over the collections that matter for the migration.
 */
async function runAuditCollections() {
  const connection = await mongoConnection.connect(config.MONGO_DB_NAME);
  const names = [
    config.MONGODB_COLLECTION_TRACKS,
    stage1TracksSpotifyCollection,
    config.MONGODB_COLLECTION_ALBUMS,
    config.MONGODB_COLLECTION_BACKUP,
    config.MONGODB_COLLECTION_REVIEW,
  ].filter(Boolean);

  const reports = [];
  for (const name of names) {
    const collection = connection.collection(name);
    reports.push(await auditCollection(collection));
  }

  return reports;
}

if (require.main === module) {
  runAuditCollections()
    .then((reports) => {
      reports.forEach(report => console.log(JSON.stringify(report)));
      process.exit(0);
    })
    .catch((error) => {
      console.error("Collection audit failed:", error);
      process.exit(1);
    });
}

module.exports = {
  auditCollection,
  runAuditCollections,
};
