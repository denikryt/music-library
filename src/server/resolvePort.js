/**
 * Resolve the HTTP port for the application entrypoint.
 *
 * CLI arguments win over `PORT`, which in turn wins over the project default.
 * This keeps `npm start -- --port 7000` and `PORT=7000 npm start` both valid.
 */
function resolvePort(argv = process.argv.slice(2), envPort = process.env.PORT) {
  for (let i = 0; i < argv.length; i += 1) {
    const entry = argv[i];
    if (entry === "--port" && argv[i + 1]) {
      return argv[i + 1];
    }
    if (typeof entry === "string" && entry.startsWith("--port=")) {
      const value = entry.slice("--port=".length);
      if (value) {
        return value;
      }
    }
  }

  return envPort || 5000;
}

module.exports = {
  resolvePort,
};
