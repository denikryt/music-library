/**
 * Main application router.
 *
 * The router now owns API, auth, and webhook routes only.
 * All browser-facing screens are handled by the Vue frontend.
 */

const Router = require("express");
const Controller = require("./controller.js");
const botModule = require("./bot/bot.js");

/**
 * Build the application router with injected auth handlers.
 */
function createRouter({ requireAdmin, authController }) {
  const router = new Router();

  // Public API reads.
  router.get("/api/tracks", Controller.apiGetTracks);
  router.get("/api/tracks/:id", Controller.apiGetTrackById);
  router.get("/api/albums", Controller.apiGetAlbums);
  router.get("/api/albums/by-url", Controller.getAlbumTagsByUrl);
  router.get("/api/albums/:id", Controller.apiGetAlbumById);
  router.post("/api/auth/login", authController.login);
  router.post("/api/auth/logout", authController.logout);
  router.get("/api/auth/session", authController.getSession);
  router.get("/api/tags", Controller.getAllTags);
  router.get("/api/items/:id", Controller.apiGetItemById);
  router.get("/api/artists", Controller.apiGetArtists);

  // Protected API writes and privileged metadata routes.
  router.post("/api/tracks", requireAdmin, Controller.apiCreateTrack);
  router.put("/api/tracks/:id", requireAdmin, Controller.apiUpdateTrack);
  router.delete("/api/tracks/:id", requireAdmin, Controller.apiDeleteTrack);
  router.get("/api/review", requireAdmin, Controller.apiGetReview);
  router.get("/api/review/:id", requireAdmin, Controller.apiGetReviewById);
  router.put("/api/review/:id", requireAdmin, Controller.apiUpdateReview);
  router.post("/api/review/:id/approve-track", requireAdmin, Controller.apiApproveReviewAsTrack);
  router.post("/api/review/:id/approve-album", requireAdmin, Controller.apiApproveReviewAsAlbum);
  router.put("/api/items/:id", requireAdmin, Controller.apiUpdateItem);
  router.put("/api/albums/:id", requireAdmin, Controller.apiUpdateAlbum);
  router.delete("/api/albums/:id", requireAdmin, Controller.apiDeleteAlbum);
  router.get("/api/discord/channels", requireAdmin, Controller.apiGetDiscordChannels);
  router.post("/api/discord/:id", requireAdmin, Controller.apiPublishDiscord);

  // Discord tag lookup is used by the publish flow and should stay protected.
  router.get("/discord/channel/:channelId/tags", requireAdmin, Controller.getForumChannelTags);
  router.get("/discord/thread/:threadId/tags", requireAdmin, Controller.getThreadTags);

  // Webhook and deletion sync routes stay server-to-server and bypass browser auth.
  router.post("/discord/thread/deleted", Controller.handleDiscordThreadDeletion);
  router.post("/discord/channel/deleted", Controller.handleDiscordChannelDeletion);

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
