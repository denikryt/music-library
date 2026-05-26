const path = require("node:path");
const { MongoMemoryServer } = require("mongodb-memory-server-core");

const MONGODB_TEST_VERSION = process.env.MONGOMS_VERSION || "7.0.14";
const DOWNLOAD_DIR = process.env.MONGOMS_DOWNLOAD_DIR || path.resolve(__dirname, "../../.cache/mongodb-binaries");

async function createTestMongoServer() {
  return MongoMemoryServer.create({
    binary: {
      version: MONGODB_TEST_VERSION,
      downloadDir: DOWNLOAD_DIR,
    },
    instance: {
      storageEngine: "wiredTiger",
    },
  });
}

module.exports = {
  createTestMongoServer,
  MONGODB_TEST_VERSION,
  DOWNLOAD_DIR,
};
