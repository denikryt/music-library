/**
 * Stage 1 review-album transfer script.
 *
 * Known YouTube albums should leave the review queue during stage 1 so review
 * remains a live pending queue instead of a mix of pending and already-sorted
 * records.
 */

const config = require("../../config.js");
const mongoConnection = require("../../src/db/mongoConnection.js");

/**
 * Copy one review album into albums unless the target URL already exists.
 *
 * The helper returns a structured outcome so rollout logs can distinguish
 * moved documents from safe duplicate skips.
 */
async function moveOneReviewAlbum({ reviewCollection, albumCollection, document }) {
  const existingAlbum = await albumCollection.findOne({ url: document.url }, { projection: { _id: 1 } });
  if (existingAlbum) {
    await reviewCollection.deleteOne({ _id: document._id });
    return { status: "duplicate-removed", url: document.url };
  }

  const copy = { ...document };
  delete copy._id;

  await albumCollection.insertOne(copy);
  await reviewCollection.deleteOne({ _id: document._id });

  return { status: "moved", url: document.url };
}

/**
 * Move every `type: "album"` document out of review into albums.
 */
async function runMoveReviewAlbumsToAlbums() {
  const connection = await mongoConnection.connect(config.MONGO_DB_NAME);
  const reviewCollection = connection.collection(config.MONGODB_COLLECTION_REVIEW);
  const albumCollection = connection.collection(config.MONGODB_COLLECTION_ALBUMS);
  const reviewAlbums = await reviewCollection.find({ type: "album" }).toArray();

  const outcomes = [];
  for (const document of reviewAlbums) {
    outcomes.push(await moveOneReviewAlbum({ reviewCollection, albumCollection, document }));
  }

  return outcomes;
}

if (require.main === module) {
  runMoveReviewAlbumsToAlbums()
    .then((outcomes) => {
      outcomes.forEach(outcome => console.log(JSON.stringify(outcome)));
      process.exit(0);
    })
    .catch((error) => {
      console.error("Review album transfer failed:", error);
      process.exit(1);
    });
}

module.exports = {
  moveOneReviewAlbum,
  runMoveReviewAlbumsToAlbums,
};
