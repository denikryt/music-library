const Router = require("express");
const Controller = require("./controller.js");
const botModule = require("./bot/bot.js");

const router = new Router();

router.get('/', (req, res) => {
  res.redirect('/tracks');
});

router.get("/albums", Controller.all_albums_gallery);

router.get("/tracks", Controller.all_tracks_gallery);

router.get("/list/tracks", Controller.all_tracks_table);

router.get("/list/albums", Controller.all_albums_table);

// REST API
router.get("/api/tracks", Controller.apiGetTracks);
router.get("/api/tracks/:id", Controller.apiGetTrackById);
router.post("/api/tracks", Controller.apiCreateTrack);
router.put("/api/tracks/:id", Controller.apiUpdateTrack);
router.delete("/api/tracks/:id", Controller.apiDeleteTrack);

router.get("/api/albums", Controller.apiGetAlbums);
router.get("/api/albums/by-url", Controller.getAlbumTagsByUrl);
router.get("/api/albums/:id", Controller.apiGetAlbumById);
router.put("/api/albums/:id", Controller.apiUpdateAlbum);
router.delete("/api/albums/:id", Controller.apiDeleteAlbum);

router.get("/api/tags", Controller.getAllTags);

router.get("/api/items/:id", Controller.apiGetItemById);
router.put("/api/items/:id", Controller.apiUpdateItem);

router.get("/api/artists", Controller.apiGetArtists);

router.get("/api/discord/channels", Controller.apiGetDiscordChannels);
router.post("/api/discord/:id", Controller.apiPublishDiscord);

router.get("/artists", Controller.artists_render);

router.get("/albums", Controller.albums_render);

router.get("/edit/:id", Controller.form_render);
router.get("/post_message/:id", Controller.post_message_render);
router.post("/post_message/:id", Controller.publishDiscordPost);

router.post("/update/:id", Controller.update);

router.post("/delete/:id", Controller.deleteTrack);

router.post("/add/:url", Controller.createNewTrack);

router.get("/css/:filename", Controller.serveCSS);

router.get("/script/:filename", Controller.serveScripts);
router.get("/discord/channel/:channelId/tags", Controller.getForumChannelTags);
router.get("/discord/thread/:threadId/tags", Controller.getThreadTags);
router.post("/discord/thread/deleted", Controller.handleDiscordThreadDeletion);
router.post("/discord/channel/deleted", Controller.handleDiscordChannelDeletion);

if (process.env.BOT_TOKEN) {
  // register webhook endpoint only when BOT_TOKEN is configured
  router.post(`/bot${process.env.BOT_TOKEN}`, (req, res) => {
    // ensure bot instance exists and has processUpdate
    if (botModule && botModule.bot && typeof botModule.bot.processUpdate === 'function') {
      botModule.bot.processUpdate(req.body);
    }
    res.sendStatus(200);
  });
} else {
  console.warn('BOT_TOKEN not set — webhook route for Telegram will not be registered.');
}

module.exports = router;
