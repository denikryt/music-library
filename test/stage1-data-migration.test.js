/**
 * Runtime-style tests for the stage 1 data migration foundation.
 *
 * These assertions protect the server-side binding that must hold after the
 * first migration stage: the working `Track` model must bind to `tracks`,
 * `Review` must exist as a first-class model, and shared database helpers must
 * be able to find and update review documents without special-case callers.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { createTestMongoServer } = require("./helpers/testMongoServer.js");

let mongoServer;
let models;
let DataBase;
let normalizeReviewDocument;
let validateRenamePlan;
let moveOneReviewAlbum;
let mongoConnection;

/**
 * Configure the process environment before loading the migration-aware modules.
 */
function configureTestEnv(uri, dbName) {
  process.env.MONGODB_URI = uri;
  process.env.MONGO_DB_NAME = dbName;
  process.env.MONGODB_COLLECTION_TRACKS = "tracks_test";
  process.env.MONGODB_COLLECTION_TRACKS_SPOTIFY = "tracks_spotify_legacy_test";
  process.env.MONGODB_COLLECTION_ALBUMS = "albums_test";
  process.env.MONGODB_COLLECTION_REVIEW = "review_test";
  process.env.MONGODB_COLLECTION_USERS = "users_test";
  process.env.NODE_ENV = "test";
}

/**
 * Reload project modules so the temporary test environment is observed.
 */
function loadProjectModules() {
  for (const modulePath of [
    "../config.js",
    "../src/models.js",
    "../src/db/database.js",
    "../src/db/mongoConnection.js",
    "../scripts/migrations/normalize-review-schema.js",
    "../scripts/migrations/rename-track-collections.js",
    "../scripts/migrations/move-review-albums-to-albums.js",
  ]) {
    delete require.cache[require.resolve(modulePath)];
  }

  models = require("../src/models.js");
  DataBase = require("../src/db/database.js");
  mongoConnection = require("../src/db/mongoConnection.js");
  ({ normalizeReviewDocument } = require("../scripts/migrations/normalize-review-schema.js"));
  ({ validateRenamePlan } = require("../scripts/migrations/rename-track-collections.js"));
  ({ moveOneReviewAlbum } = require("../scripts/migrations/move-review-albums-to-albums.js"));
}

test.before(async () => {
  mongoServer = await createTestMongoServer();
  configureTestEnv(mongoServer.getUri(), "music_library_stage1_migration_test");
  loadProjectModules();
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

test("track binds to the working tracks collection and review has a dedicated model", async () => {
  assert.equal(models.Track.collection.collectionName, "tracks_test");
  assert.equal(models.Review.collection.collectionName, "review_test");
});

test("database helpers can find and update documents inside review", async () => {
  const database = new DataBase(process.env.MONGO_DB_NAME);
  const createdReview = await models.Review.create({
    url: "https://youtube.example.com/watch?v=review-track",
    thumbnail: "https://example.com/review-track.jpg",
    type: "track",
    name: "Pending Track",
    review_required: true,
    source: "youtube",
  });

  const found = await database.findById(createdReview._id);
  assert.equal(found.name, "Pending Track");
  assert.equal(found.review_required, true);

  const { updatedDoc, updatedType } = await database.updateById(createdReview._id, {
    name: "Reviewed Track",
    review_status: "pending",
  });

  assert.equal(updatedType, "review");
  assert.equal(updatedDoc.name, "Reviewed Track");
  assert.equal(updatedDoc.review_status, "pending");
});

test("review normalization converts legacy youtube fields into the shared schema", async () => {
  const normalized = normalizeReviewDocument({
    url: "https://youtube.example.com/watch?v=legacy",
    thumbnail: "https://example.com/legacy.jpg",
    type: "track",
    name: "Legacy Track",
    tag: "Andean",
    album: "Music Of The Andes",
  });

  assert.deepEqual(normalized.tags, ["Andean"]);
  assert.equal(normalized.album_name, "Music Of The Andes");
  assert.equal(normalized.source, "youtube");
  assert.equal(normalized.review_required, true);
  assert.equal("tag" in normalized, false);
  assert.equal("album" in normalized, false);
});

test("rename planning fails when the target collection name is already occupied", async () => {
  assert.throws(
    () => validateRenamePlan({
      existingCollections: ["tracks", "tracks-spotify"],
      sourceName: "tracks-spotify",
      targetName: "tracks",
    }),
    /already exists/i,
  );
});

test("review album duplicates are removed from review without creating duplicate albums", async () => {
  const reviewCollection = mongoose.connection.collection("review_test");
  const albumCollection = mongoose.connection.collection("albums_test");

  const existingAlbum = await albumCollection.insertOne({
    url: "https://youtube.example.com/playlist?list=duplicate",
    thumbnail: "https://example.com/album.jpg",
    type: "album",
    name: "Existing Album",
  });
  const reviewAlbum = await reviewCollection.insertOne({
    url: "https://youtube.example.com/playlist?list=duplicate",
    thumbnail: "https://example.com/review-album.jpg",
    type: "album",
    name: "Duplicate Review Album",
    review_required: true,
  });

  const outcome = await moveOneReviewAlbum({
    reviewCollection,
    albumCollection,
    document: { _id: reviewAlbum.insertedId, url: "https://youtube.example.com/playlist?list=duplicate" },
  });

  assert.equal(outcome.status, "duplicate-removed");
  assert.equal(await reviewCollection.countDocuments({}), 0);
  assert.equal(await albumCollection.countDocuments({}), 1);
  assert.ok(existingAlbum.insertedId);
});
