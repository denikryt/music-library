/**
 * Runtime-style acceptance tests for the final cleanup stage.
 *
 * These checks protect the final architecture rather than one isolated layer:
 * runtime config must stop exposing `tracks-spotify`, final audit reporting
 * must describe the real live collections, and partial backup cleanup must
 * touch only the two agreed legacy backup collections.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { createTestMongoServer } = require("./helpers/testMongoServer.js");

let mongoServer;
let mongoConnection;
let buildFinalAuditReport;
let deleteCollectionsIfPresent;
let dedupeCollectionByUrl;

/**
 * Configure the temporary test database and collection names.
 */
function configureTestEnv(uri, dbName) {
  process.env.MONGODB_URI = uri;
  process.env.MONGO_DB_NAME = dbName;
  process.env.MONGODB_COLLECTION_TRACKS = "tracks_test";
  process.env.MONGODB_COLLECTION_ALBUMS = "albums_test";
  process.env.MONGODB_COLLECTION_REVIEW = "review_test";
  process.env.MONGODB_COLLECTION_BACKUP = "backup_test";
  process.env.NODE_ENV = "test";
}

/**
 * Reload the final audit modules against the current test environment.
 */
function loadStage4Modules() {
  for (const modulePath of [
    "../config.js",
    "../src/db/mongoConnection.js",
    "../scripts/migrations/final-audit-report.js",
  ]) {
    delete require.cache[require.resolve(modulePath)];
  }

  const finalAuditModule = require("../scripts/migrations/final-audit-report.js");
  mongoConnection = require("../src/db/mongoConnection.js");
  buildFinalAuditReport = finalAuditModule.buildFinalAuditReport;
  deleteCollectionsIfPresent = finalAuditModule.deleteCollectionsIfPresent;
  dedupeCollectionByUrl = finalAuditModule.dedupeCollectionByUrl;
}

test.before(async () => {
  mongoServer = await createTestMongoServer();
  configureTestEnv(mongoServer.getUri(), "music_library_stage4_acceptance_test");
  loadStage4Modules();
  await mongoConnection.connect(process.env.MONGO_DB_NAME);
});

test.after(async () => {
  if (mongoConnection) {
    await mongoConnection.close().catch(() => {});
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test.beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});

test("runtime config no longer exports tracks-spotify as a working collection key", async () => {
  delete require.cache[require.resolve("../config.js")];
  const config = require("../config.js");

  assert.equal("MONGODB_COLLECTION_TRACKS_SPOTIFY" in config, false);
  assert.equal(config.MONGODB_COLLECTION_TRACKS, "tracks_test");
  assert.equal(config.MONGODB_COLLECTION_REVIEW, "review_test");
});

test("final audit report describes live collections, duplicates, and legacy-field drift", async () => {
  const db = mongoose.connection;

  await db.collection("tracks_test").insertMany([
    {
      url: "https://example.com/track-1",
      thumbnail: "https://example.com/track-1.jpg",
      type: "track",
      name: "Track One",
    },
    {
      url: "https://example.com/track-1",
      thumbnail: "https://example.com/track-1b.jpg",
      type: "track",
      name: "Track One Duplicate",
    },
  ]);

  await db.collection("albums_test").insertOne({
    url: "https://example.com/album-1",
    thumbnail: "https://example.com/album-1.jpg",
    type: "album",
    name: "Album One",
  });

  await db.collection("review_test").insertOne({
    url: "https://example.com/review-1",
    thumbnail: "https://example.com/review-1.jpg",
    type: "track",
    name: "Review One",
    tag: "LegacyTag",
    album: "Legacy Album Name",
  });

  await db.collection("backup_test").insertOne({
    url: "https://example.com/backup-1",
    thumbnail: "https://example.com/backup-1.jpg",
    type: "track",
    name: "Backup One",
  });

  await db.createCollection("tracks_backup_before_review_migration");
  await db.createCollection("tracks_spotify_backup_before_review_migration");
  await db.createCollection("albums_backup_before_review_migration");
  await db.createCollection("backup_backup_before_review_migration");

  const report = await buildFinalAuditReport(db);

  assert.equal(report.runtimeCollections.tracks.total, 2);
  assert.equal(report.runtimeCollections.albums.total, 1);
  assert.equal(report.runtimeCollections.review.total, 1);
  assert.equal(report.runtimeCollections.review.legacyTagCount, 1);
  assert.equal(report.runtimeCollections.review.legacyAlbumCount, 1);
  assert.equal(report.duplicateUrls.tracks.length, 1);
  assert.equal(report.duplicateUrls.tracks[0]._id, "https://example.com/track-1");
  assert.equal(report.backupCollections.backupExists, true);
  assert.equal(report.backupCollections.backupMigrationCopyExists, true);
  assert.equal(report.backupCollections.retainedArchives.length, 3);
});

test("partial backup cleanup deletes only backup and its migration copy", async () => {
  const db = mongoose.connection;

  await db.createCollection("backup_test");
  await db.createCollection("backup_backup_before_review_migration");
  await db.createCollection("tracks_backup_before_review_migration");
  await db.createCollection("tracks_spotify_backup_before_review_migration");
  await db.createCollection("albums_backup_before_review_migration");

  const outcome = await deleteCollectionsIfPresent(db, [
    "backup_test",
    "backup_backup_before_review_migration",
  ]);

  assert.deepEqual(
    outcome.deleted.sort(),
    ["backup_backup_before_review_migration", "backup_test"],
  );

  const collections = await db.db.listCollections({}, { nameOnly: true }).toArray();
  const collectionNames = collections.map((entry) => entry.name);

  assert.equal(collectionNames.includes("backup_test"), false);
  assert.equal(collectionNames.includes("backup_backup_before_review_migration"), false);
  assert.equal(collectionNames.includes("tracks_backup_before_review_migration"), true);
  assert.equal(collectionNames.includes("tracks_spotify_backup_before_review_migration"), true);
  assert.equal(collectionNames.includes("albums_backup_before_review_migration"), true);
});

test("review dedupe removes duplicate urls while retaining one canonical document", async () => {
  const db = mongoose.connection;
  const reviewCollection = db.collection("review_test");

  const firstInsert = await reviewCollection.insertOne({
    url: "https://youtube.example.com/watch?v=duplicate-review-track",
    thumbnail: "https://example.com/review-1.jpg",
    type: "track",
    name: "Duplicate Review Track",
  });

  await reviewCollection.insertOne({
    url: "https://youtube.example.com/watch?v=duplicate-review-track",
    thumbnail: "https://example.com/review-1.jpg",
    type: "track",
    name: "Duplicate Review Track",
  });

  await reviewCollection.insertOne({
    url: "https://youtube.example.com/watch?v=unique-review-track",
    thumbnail: "https://example.com/review-2.jpg",
    type: "track",
    name: "Unique Review Track",
  });

  const outcome = await dedupeCollectionByUrl(reviewCollection);

  assert.equal(outcome.duplicateGroupCount, 1);
  assert.equal(outcome.deletedCount, 1);
  assert.equal(await reviewCollection.countDocuments({}), 2);

  const retainedDocs = await reviewCollection
    .find({ url: "https://youtube.example.com/watch?v=duplicate-review-track" })
    .project({ _id: 1 })
    .toArray();

  assert.equal(retainedDocs.length, 1);
  assert.equal(String(retainedDocs[0]._id), String(firstInsert.insertedId));
});
