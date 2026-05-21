/**
 * Stage 1 collection rename script.
 *
 * The migration must make `tracks` the working collection and move the old
 * YouTube pool into `review`. The helper exports both the low-level validation
 * used by tests and the executable script entrypoint used during rollout.
 */

const config = require("../../config.js");
const mongoConnection = require("../../src/db/mongoConnection.js");

const stage1TracksSpotifyCollection = process.env.MONGODB_COLLECTION_TRACKS_SPOTIFY;

/**
 * Validate that one rename step is safe before mutating MongoDB state.
 *
 * The migration must stop early if the source collection is missing or the
 * target name is already taken, otherwise rename would silently destroy the
 * operator's assumptions about the resulting collection layout.
 */
function validateRenamePlan({ existingCollections, sourceName, targetName }) {
  if (!Array.isArray(existingCollections)) {
    throw new Error("existingCollections must be an array");
  }

  if (!existingCollections.includes(sourceName)) {
    throw new Error(`Source collection "${sourceName}" does not exist.`);
  }

  if (existingCollections.includes(targetName)) {
    throw new Error(`Target collection "${targetName}" already exists.`);
  }
}

/**
 * Rename one MongoDB collection after validation has passed.
 */
async function renameCollection(db, { sourceName, targetName }) {
  const collections = await db.db.listCollections({}, { nameOnly: true }).toArray();
  const existingCollections = collections.map(collection => collection.name);

  validateRenamePlan({ existingCollections, sourceName, targetName });
  await db.collection(sourceName).rename(targetName);
}

/**
 * Execute the stage 1 rename sequence.
 */
async function runRenameTrackCollections() {
  const connection = await mongoConnection.connect(config.MONGO_DB_NAME);

  await renameCollection(connection, {
    sourceName: config.MONGODB_COLLECTION_TRACKS,
    targetName: config.MONGODB_COLLECTION_REVIEW,
  });

  await renameCollection(connection, {
    sourceName: stage1TracksSpotifyCollection,
    targetName: config.MONGODB_COLLECTION_TRACKS,
  });
}

if (require.main === module) {
  runRenameTrackCollections()
    .then(() => {
      console.log("Stage 1 collection rename completed.");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Stage 1 collection rename failed:", error);
      process.exit(1);
    });
}

module.exports = {
  renameCollection,
  runRenameTrackCollections,
  validateRenamePlan,
};
