/**
 * Final audit script for the post-migration architecture.
 *
 * Stage 4 needs one factual report over the live MongoDB state before any
 * agreed backup collections are deleted. The script intentionally reports both
 * runtime collections and retained archive collections so operators can verify
 * that the app and the database tell the same story.
 */

const config = require("../../config.js");
const mongoConnection = require("../../src/db/mongoConnection.js");

const RETAINED_ARCHIVE_COLLECTIONS = [
  "tracks_backup_before_review_migration",
  "tracks_spotify_backup_before_review_migration",
  "albums_backup_before_review_migration",
];

const DELETE_CANDIDATE_COLLECTIONS = [
  config.MONGODB_COLLECTION_BACKUP,
  "backup_backup_before_review_migration",
].filter(Boolean);

/**
 * Count duplicate URLs in one collection.
 *
 * Duplicate URLs are a final acceptance risk because they make approval and
 * publish flows ambiguous even if the UI still renders.
 */
async function findDuplicateUrls(collection) {
  return collection.aggregate([
    { $match: { url: { $exists: true, $ne: "" } } },
    { $group: { _id: "$url", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ]).toArray();
}

/**
 * Remove duplicate URL documents while preserving the first inserted record.
 *
 * Stage 4 only needs deterministic cleanup for exact collection-local URL
 * duplicates. Keeping the earliest `_id` preserves the original queue item and
 * removes later accidental copies without inventing merge logic.
 */
async function dedupeCollectionByUrl(collection) {
  const duplicateGroups = await findDuplicateUrls(collection);
  let deletedCount = 0;

  for (const group of duplicateGroups) {
    const duplicates = await collection
      .find({ url: group._id })
      .sort({ _id: 1 })
      .project({ _id: 1 })
      .toArray();

    const removableIds = duplicates.slice(1).map((document) => document._id);
    if (!removableIds.length) {
      continue;
    }

    // The first document becomes the canonical survivor for that URL.
    const result = await collection.deleteMany({ _id: { $in: removableIds } });
    deletedCount += result.deletedCount || 0;
  }

  return {
    duplicateGroupCount: duplicateGroups.length,
    deletedCount,
  };
}

/**
 * Build one audit record for one collection.
 *
 * The report keeps the fields narrow and operationally relevant so the final
 * acceptance step can reason about drift without scanning raw documents.
 */
async function auditCollection(collection) {
  const [total, trackCount, albumCount, taggedCount, legacyTagCount, legacyAlbumCount, duplicateUrls] = await Promise.all([
    collection.countDocuments(),
    collection.countDocuments({ type: "track" }),
    collection.countDocuments({ type: "album" }),
    collection.countDocuments({ tags: { $exists: true, $ne: [] } }),
    collection.countDocuments({ tag: { $exists: true } }),
    collection.countDocuments({ album: { $exists: true } }),
    findDuplicateUrls(collection),
  ]);

  return {
    name: collection.collectionName,
    total,
    trackCount,
    albumCount,
    taggedCount,
    legacyTagCount,
    legacyAlbumCount,
    duplicateUrls,
  };
}

/**
 * Report whether one named collection currently exists in the live database.
 */
async function collectionExists(db, name) {
  if (!name) {
    return false;
  }

  const collections = await db.db.listCollections({ name }, { nameOnly: true }).toArray();
  return collections.some(collection => collection.name === name);
}

/**
 * Build the final acceptance report over runtime and archive collections.
 */
async function buildFinalAuditReport(db) {
  const runtimeCollections = {
    tracks: await auditCollection(db.collection(config.MONGODB_COLLECTION_TRACKS)),
    albums: await auditCollection(db.collection(config.MONGODB_COLLECTION_ALBUMS)),
    review: await auditCollection(db.collection(config.MONGODB_COLLECTION_REVIEW)),
  };

  const retainedArchives = [];
  for (const name of RETAINED_ARCHIVE_COLLECTIONS) {
    if (await collectionExists(db, name)) {
      retainedArchives.push(name);
    }
  }

  return {
    runtimeCollections,
    duplicateUrls: {
      tracks: runtimeCollections.tracks.duplicateUrls,
      albums: runtimeCollections.albums.duplicateUrls,
      review: runtimeCollections.review.duplicateUrls,
    },
    backupCollections: {
      backupExists: await collectionExists(db, config.MONGODB_COLLECTION_BACKUP),
      backupMigrationCopyExists: await collectionExists(db, "backup_backup_before_review_migration"),
      retainedArchives,
      deleteCandidates: DELETE_CANDIDATE_COLLECTIONS,
    },
  };
}

/**
 * Delete a defined set of legacy collections when the operator has already
 * confirmed that the final audit is green.
 */
async function deleteCollectionsIfPresent(db, names) {
  const deleted = [];
  const skipped = [];

  for (const name of names.filter(Boolean)) {
    if (await collectionExists(db, name)) {
      await db.collection(name).drop();
      deleted.push(name);
    } else {
      skipped.push(name);
    }
  }

  return { deleted, skipped };
}

/**
 * Execute the final audit report against the configured live database.
 */
async function runFinalAuditReport() {
  const db = await mongoConnection.connect(config.MONGO_DB_NAME);
  return buildFinalAuditReport(db);
}

if (require.main === module) {
  runFinalAuditReport()
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    })
    .catch((error) => {
      console.error("Final audit failed:", error);
      process.exit(1);
    });
}

module.exports = {
  RETAINED_ARCHIVE_COLLECTIONS,
  DELETE_CANDIDATE_COLLECTIONS,
  auditCollection,
  buildFinalAuditReport,
  collectionExists,
  dedupeCollectionByUrl,
  deleteCollectionsIfPresent,
  findDuplicateUrls,
  runFinalAuditReport,
};
