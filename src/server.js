/**
 * Production/dev server bootstrap.
 *
 * The app itself lives in `app.js` so tests can exercise the full HTTP stack
 * without opening a listener. This file only owns runtime startup and shutdown.
 */

const { createApp } = require("./app.js");
const { resolvePort } = require("./server/resolvePort.js");

/**
 * Start the HTTP listener and return the server instance for shutdown hooks.
 */
function startServer() {
  const PORT = resolvePort();
  const app = createApp();

  const server = app.listen(PORT, async () => {
    console.log(`server started on port ${PORT}`);
    console.log(`Open the web app: http://localhost:${PORT}`);

    if (process.env.DISCORD_BOT_TOKEN && process.env.DISCORD_GUILD_ID) {
      const { startDiscordListener } = require("../scripts/discord-bot-listener");
      startDiscordListener();
    } else {
      console.warn("Discord bot listener not started: missing DISCORD_BOT_TOKEN or DISCORD_GUILD_ID.");
    }
  });

  return { server, PORT };
}

let server;
let PORT;

if (require.main === module) {
  ({ server, PORT } = startServer());
}

/**
 * Close the HTTP listener on shutdown signals so dev and production exits
 * do not leave dangling sockets behind.
 */
function closeServer() {
  if (!server) {
    return;
  }
  server.close(() => {
    console.log("HTTP server closed");
  });
}

process.on("SIGTERM", () => {
  console.log("SIGTERM signal received: closing HTTP server");
  closeServer();
});

process.on("SIGINT", () => {
  console.log("SIGINT signal received: closing HTTP server");
  if (!server) {
    process.exit(0);
    return;
  }

  server.close(() => {
    console.log("HTTP server closed");
    process.exit(0);
  });
});

module.exports = {
  startServer,
};
