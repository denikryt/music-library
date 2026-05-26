const { MongoBinary } = require("mongodb-memory-server-core");
const { MONGODB_TEST_VERSION, DOWNLOAD_DIR } = require("./testMongoServer.js");

async function main() {
  console.log(`Preparing MongoDB test binary ${MONGODB_TEST_VERSION}`);
  console.log(`MongoDB binary cache: ${DOWNLOAD_DIR}`);

  const binaryPath = await MongoBinary.getPath({
    version: MONGODB_TEST_VERSION,
    downloadDir: DOWNLOAD_DIR,
  });

  console.log(`MongoDB test binary ready: ${binaryPath}`);
}

main().catch((error) => {
  console.error("Failed to prepare MongoDB test binary.");
  console.error("The DB integration tests require a cached mongod binary or network access to download it once.");
  console.error("Set MONGOMS_DOWNLOAD_DIR to a writable cache directory, or pre-populate the default .cache/mongodb-binaries directory.");
  console.error(error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
