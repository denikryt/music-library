const Router = require("express");
const Controller = require("./controllers/controller.js");
const botModule = require("./bot/bot.js");

const router = new Router();

router.get("/", Controller.all_tracks);

router.get("/songs", Controller.songs_render);

router.get("/artists", Controller.artists_render);

router.get("/albums", Controller.albums_render);

router.get("/edit/:id", Controller.form_render);

router.post("/update/:id", Controller.update);

router.post("/delete/:id", Controller.deleteTrack);

router.post("/add/:url", Controller.createNewTrack);

router.get("/css/:filename", Controller.serveCSS);

router.get("/script/:filename", Controller.serveScripts);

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
