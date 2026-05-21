/**
 * Stage 1 backup script for source collections.
 *
 * The migration starts with destructive rename operations, so every source
 * collection must be copied to an explicit backup collection first.
 */

const config = require("../../config.js");
const mongoConnection = require("../../src/db/mongoConnection.js");

const stage1TracksSpotifyCollection = process.env.MONGODB_COLLECTION_TRACKS_SPOTIFY;

/**
 * Copy one collection into a named backup collection.
 *
 * The script refuses to overwrite an existing backup so operators do not lose
 * their last known-good snapshot by rerunning the command carelessly.
 */
async function backupCollection({ db, sourceName, backupName }) {
  const collections = await db.db.listCollections({}, { nameOnly: true }).toArray();
  const existingCollections = collections.map(collection => collection.name);

  if (!existingCollections.includes(sourceName)) {
    throw new Error(`Source collection "${sourceName}" does not exist.`);
  }

  if (existingCollections.includes(backupName)) {
    throw new Error(`Backup collection "${backupName}" already exists.`);
  }

  const sourceCollection = db.collection(sourceName);
  const backupCollectionRef = db.collection(backupName);
  const documents = await sourceCollection.find({}).toArray();

  if (documents.length) {
    await backupCollectionRef.insertMany(documents);
  } else {
    await db.db.createCollection(backupName);
  }
}

/**
 * Execute backups for the collections used by the stage 1 migration.
 */
async function runBackupCollections() {
  const db = await mongoConnection.connect(config.MONGO_DB_NAME);
  const backupPlan = [
    {
      sourceName: config.MONGODB_COLLECTION_TRACKS,
      backupName: "tracks_backup_before_review_migration",
    },
    {
      sourceName: stage1TracksSpotifyCollection,
      backupName: "tracks_spotify_backup_before_review_migration",
    },
    {
      sourceName: config.MONGODB_COLLECTION_ALBUMS,
      backupName: "albums_backup_before_review_migration",
    },
    {
      sourceName: config.MONGODB_COLLECTION_BACKUP,
      backupName: "backup_backup_before_review_migration",
    },
  ].filter(entry => entry.sourceName);

  for (const entry of backupPlan) {
    await backupCollection({ db, ...entry });
  }
}

if (require.main === module) {
  runBackupCollections()
    .then(() => {
      console.log("Stage 1 backups completed.");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Stage 1 backups failed:", error);
      process.exit(1);
    });
}

module.exports = {
  backupCollection,
  runBackupCollections,
};
