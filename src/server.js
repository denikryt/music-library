const express = require("express");
const Router = require("./router.js");
const exphbs = require("express-handlebars");
const path = require("path");
const telegramBot = require("./bot/bot.js");
const helpers = require("handlebars-helpers")();
const { startDiscordListener } = require("../scripts/discord-bot-listener");

const PORT = process.env.PORT || 5000;

const app = express();

const hbs = exphbs.create({
  defaultLayout: "main",
  extname: "hbs",
  helpers: {
    range: function (start, end) {
      start = parseInt(start, 10);
      end = parseInt(end, 10);
      if (isNaN(start) || isNaN(end) || end < start) return [];
      const arr = [];
      for (let i = start; i <= end; i++) arr.push(i);
      return arr;
    },
    eq: function (a, b) {
      // loose equality intentionally to match different types from context
      return a == b;
    },
    or: function () {
    return Array.prototype.slice.call(arguments, 0, -1).some(Boolean);
    },
    json: function (context) {
      return JSON.stringify(context);
    },
  },
  runtimeOptions: {
    allowProtoPropertiesByDefault: true,
    allowProtoMethodsByDefault: true
  }
});

app.engine("hbs", hbs.engine); 
app.set("view engine", "hbs");
app.set("views", "views");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "../public")));

app.use((req, res, next) => {
  const trimmedPath = req.path.replace(/\/$/, '') || '/';
  let basePath = trimmedPath;

  if (basePath.startsWith('/list/')) {
    basePath = basePath.slice('/list'.length);
    if (!basePath.startsWith('/')) {
      basePath = `/${basePath}`;
    }
  } else if (basePath === '/list') {
    basePath = '/tracks';
  }

  if (basePath === '/' || basePath === '') {
    basePath = '/tracks';
  }

  const isListView = trimmedPath.startsWith('/list/');

  res.locals.currentPath = trimmedPath;
  res.locals.listViewPath = isListView ? trimmedPath : `/list${basePath}`;
  res.locals.galleryViewPath = basePath;
  res.locals.tracksNavPath = isListView ? '/list/tracks' : '/tracks';
  res.locals.albumsNavPath = isListView ? '/list/albums' : '/albums';

  next();
});

app.use(Router);

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/dist/index.html'));
  });
}

// telegramBot.listen();

const server = app.listen(PORT, async () => {
  console.log(`server started on port ${PORT}`);
  const localUrl = `http://localhost:${PORT}`;
  console.log(`Open the web app: ${localUrl}`);

  if (process.env.DISCORD_BOT_TOKEN && process.env.DISCORD_GUILD_ID) {
    startDiscordListener();
  } else {
    console.warn("Discord bot listener not started: missing DISCORD_BOT_TOKEN or DISCORD_GUILD_ID.");
  }
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});
