/**
 * Main application router.
 *
 * The router now owns API, auth, and webhook routes only.
 * All browser-facing screens are handled by the Vue frontend.
 */

const Router = require("express");
const botModule = require("./bot/bot.js");
const config = require("../config.js");
const mongoConnection = require("./db/mongoConnection.js");
const { catalogController } = require("./controllers/catalogController.js");
const { reviewController } = require("./controllers/reviewController.js");
const { discordController } = require("./controllers/discordController.js");

/**
 * Build the application router with injected auth handlers.
 */
function createRouter({ requireAdmin, authController }) {
  const router = new Router();

  // Match the previous controller-side connection bootstrap so public catalog
  // reads still work before any auth request happens.
  mongoConnection.connect(config.MONGO_DB_NAME).catch((error) => {
    console.error("Failed to connect MongoDB for runtime routes:", error);
  });

  // Public API reads.
  router.get("/api/tracks", catalogController.getTracks);
  router.get("/api/tracks/:id", catalogController.getTrackById);
  router.get("/api/albums", catalogController.getAlbums);
  router.get("/api/albums/by-url", catalogController.getAlbumTagsByUrl);
  router.get("/api/albums/:id", catalogController.getAlbumById);
  router.get("/api/review", reviewController.getReview);
  router.get("/api/review/:id", reviewController.getReviewById);
  router.post("/api/auth/login", authController.login);
  router.post("/api/auth/logout", authController.logout);
  router.get("/api/auth/session", authController.getSession);
  router.get("/api/tags", catalogController.getAllTags);
  router.get("/api/artists", catalogController.getArtists);

  // Protected API writes and privileged metadata routes.
  router.post("/api/tracks", requireAdmin, catalogController.createTrack);
  router.put("/api/tracks/:id", requireAdmin, catalogController.updateTrack);
  router.delete("/api/tracks/:id", requireAdmin, catalogController.deleteTrack);
  router.put("/api/review/:id", requireAdmin, reviewController.updateReview);
  router.post("/api/review/:id/approve-track", requireAdmin, reviewController.approveReviewAsTrack);
  router.post("/api/review/:id/approve-album", requireAdmin, reviewController.approveReviewAsAlbum);
  router.put("/api/albums/:id", requireAdmin, catalogController.updateAlbum);
  router.delete("/api/albums/:id", requireAdmin, catalogController.deleteAlbum);
  router.get("/api/discord/channels", requireAdmin, discordController.getDiscordChannels);
  router.post("/api/discord/:collection/:id", requireAdmin, discordController.publishDiscord);

  // Discord tag lookup is used by the publish flow and should stay protected.
  router.get("/discord/channel/:channelId/tags", requireAdmin, discordController.getForumChannelTags);
  router.get("/discord/thread/:threadId/tags", requireAdmin, discordController.getThreadTags);

  // Webhook and deletion sync routes stay server-to-server and bypass browser auth.
  router.post("/discord/thread/deleted", discordController.handleDiscordThreadDeletion);
  router.post("/discord/channel/deleted", discordController.handleDiscordChannelDeletion);

  if (process.env.BOT_TOKEN) {
    // Keep Telegram webhook registration conditional so local dev stays simple.
    router.post(`/bot${process.env.BOT_TOKEN}`, (req, res) => {
      if (botModule && botModule.bot && typeof botModule.bot.processUpdate === "function") {
        botModule.bot.processUpdate(req.body);
      }
      res.sendStatus(200);
    });
  } else {
    console.warn("BOT_TOKEN not set — webhook route for Telegram will not be registered.");
  }

  return router;
}

module.exports = {
  createRouter,
};
