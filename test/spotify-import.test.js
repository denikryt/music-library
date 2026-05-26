/**
 * Runtime behavior tests for the admin-only Spotify library import flow.
 *
 * The tests exercise the real Express routes with a temporary MongoDB instance
 * and a local fake Spotify server. This keeps OAuth, pagination, dedup, and
 * persistence behavior on real runtime paths while mocking only the external
 * Spotify network boundary.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");
const request = require("supertest");
const mongoose = require("mongoose");
const { createTestMongoServer } = require("./helpers/testMongoServer.js");

let mongoServer;
let app;
let authService;
let models;
let spotifyServer;
let spotifyState;
const spotifyImportLogPath = path.join(process.cwd(), ".cache", "test-spotify-import.log");

/**
 * Build a deterministic fake Spotify API payload set for runtime tests.
 *
 * The data covers:
 * - one duplicate track URL that should be skipped;
 * - one duplicate album URL that should be skipped;
 * - multiple saved track pages to prove pagination works.
 */
function createSpotifyFixture() {
  return {
    tokenResponse: {
      access_token: "spotify-access-token",
      refresh_token: "spotify-refresh-token",
      expires_in: 3600,
      token_type: "Bearer",
    },
    tracksPages: [
      {
        items: [
          {
            added_at: "2025-11-10T12:00:00Z",
            track: {
              type: "track",
              name: "Imported Track One",
              external_urls: { spotify: "https://open.spotify.com/track/imported-track-one" },
              artists: [{ name: "Artist One" }],
              album: {
                name: "Album One",
                external_urls: { spotify: "https://open.spotify.com/album/imported-album-one" },
                images: [{ url: "https://example.com/imported-track-one.jpg" }],
              },
            },
          },
          {
            added_at: "2025-11-11T12:00:00Z",
            track: {
              type: "track",
              name: "Duplicate Track",
              external_urls: { spotify: "https://open.spotify.com/track/existing-track" },
              artists: [{ name: "Existing Artist" }],
              album: {
                name: "Existing Album",
                external_urls: { spotify: "https://open.spotify.com/album/existing-album" },
                images: [{ url: "https://example.com/existing-track.jpg" }],
              },
            },
          },
        ],
        next: "/v1/me/tracks?page=2",
      },
      {
        items: [
          {
            added_at: "2025-11-12T12:00:00Z",
            track: {
              type: "track",
              name: "Imported Track Two",
              external_urls: { spotify: "https://open.spotify.com/track/imported-track-two" },
              artists: [{ name: "Artist Two" }],
              album: {
                name: "Album Two",
                external_urls: { spotify: "https://open.spotify.com/album/imported-album-two" },
                images: [{ url: "https://example.com/imported-track-two.jpg" }],
              },
            },
          },
        ],
        next: null,
      },
    ],
    albumsPages: [
      {
        items: [
          {
            added_at: "2025-11-13T12:00:00Z",
            album: {
              type: "album",
              name: "Imported Album Three",
              external_urls: { spotify: "https://open.spotify.com/album/imported-album-three" },
              artists: [{ name: "Album Artist Three" }],
              images: [{ url: "https://example.com/imported-album-three.jpg" }],
            },
          },
          {
            added_at: "2025-11-14T12:00:00Z",
            album: {
              type: "album",
              name: "Duplicate Album",
              external_urls: { spotify: "https://open.spotify.com/album/existing-album" },
              artists: [{ name: "Existing Album Artist" }],
              images: [{ url: "https://example.com/existing-album.jpg" }],
            },
          },
        ],
        next: null,
      },
    ],
  };
}

/**
 * Read one full HTTP request body as UTF-8 text.
 */
function readRequestBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => resolve(body));
  });
}

/**
 * Start a local fake Spotify server for OAuth/token and saved-library calls.
 */
async function startFakeSpotifyServer(fixture) {
  spotifyState = {
    authorizeHits: 0,
    tokenHits: 0,
    tracksHits: 0,
    albumsHits: 0,
  };

  const server = http.createServer(async (req, res) => {
    const requestUrl = new URL(req.url, "http://127.0.0.1");

    if (req.method === "GET" && requestUrl.pathname === "/authorize") {
      spotifyState.authorizeHits += 1;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === "POST" && requestUrl.pathname === "/api/token") {
      spotifyState.tokenHits += 1;
      const body = await readRequestBody(req);
      assert.match(body, /grant_type=authorization_code/);
      assert.match(body, /code=test-spotify-code/);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(fixture.tokenResponse));
      return;
    }

    if (req.method === "GET" && requestUrl.pathname === "/v1/me/tracks") {
      spotifyState.tracksHits += 1;
      const page = requestUrl.searchParams.get("page");
      const payload = page === "2" ? fixture.tracksPages[1] : fixture.tracksPages[0];
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(payload));
      return;
    }

    if (req.method === "GET" && requestUrl.pathname === "/v1/me/albums") {
      spotifyState.albumsHits += 1;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(fixture.albumsPages[0]));
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  return server;
}

/**
 * Return the base URL for one started local HTTP server.
 */
function serverBaseUrl(server) {
  const address = server.address();
  return `http://127.0.0.1:${address.port}`;
}

/**
 * Reset process env for the temporary app under test.
 */
function configureTestEnv(uri, dbName, fakeSpotifyBaseUrl, { debug = false } = {}) {
  process.env.MONGODB_URI = uri;
  process.env.MONGO_DB_NAME = dbName;
  process.env.MONGODB_COLLECTION_TRACKS = "tracks_test";
  process.env.MONGODB_COLLECTION_ALBUMS = "albums_test";
  process.env.MONGODB_COLLECTION_REVIEW = "review_test";
  process.env.SESSION_SECRET = "test-session-secret";
  process.env.NODE_ENV = "test";
  process.env.FRONTEND_DEV_ORIGIN = "http://127.0.0.1:4173";
  process.env.SPOTIFY_CLIENT_ID = "spotify-client-id";
  process.env.SPOTIFY_CLIENT_SECRET = "spotify-client-secret";
  process.env.SPOTIFY_REDIRECT_URI = "http://127.0.0.1:5000/api/spotify/import/callback";
  process.env.SPOTIFY_ACCOUNTS_BASE_URL = fakeSpotifyBaseUrl;
  process.env.SPOTIFY_API_BASE_URL = `${fakeSpotifyBaseUrl}/v1`;
  process.env.SPOTIFY_IMPORT_LOG_PATH = spotifyImportLogPath;
  process.env.SPOTIFY_IMPORT_DEBUG = debug ? "1" : "0";
}

/**
 * Load a fresh app/runtime triple after env-sensitive Spotify config changes.
 */
function loadSpotifyImportRuntime() {
  clearSpotifyImportModuleCache();
  ({ createApp: app } = require("../src/app.js"));
  authService = require("../src/auth/service.js");
  models = require("../src/models.js");
}

/**
 * Clear cached modules so the app picks up the test env variables.
 */
function clearSpotifyImportModuleCache() {
  for (const modulePath of [
    "../config.js",
    "../src/models.js",
    "../src/app.js",
    "../src/router.js",
    "../src/auth/service.js",
    "../src/controllers/catalogController.js",
    "../src/controllers/spotifyImportController.js",
    "../src/services/spotifyOAuthService.js",
    "../src/services/spotifyImportService.js",
    "../src/services/spotifyImportLogger.js",
  ]) {
    try {
      delete require.cache[require.resolve(modulePath)];
    } catch {
      // Ignore absent modules before the implementation exists.
    }
  }
}

test.before(async () => {
  const fixture = createSpotifyFixture();
  spotifyServer = await startFakeSpotifyServer(fixture);
  mongoServer = await createTestMongoServer();
  const dbName = "music_library_spotify_import_test";
  configureTestEnv(mongoServer.getUri(), dbName, serverBaseUrl(spotifyServer));
  loadSpotifyImportRuntime();
});

test.after(async () => {
  await mongoose.disconnect().catch(() => {});
  if (spotifyServer) {
    await new Promise((resolve, reject) => {
      spotifyServer.close((error) => (error ? reject(error) : resolve()));
    }).catch(() => {});
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test.beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  fs.rmSync(spotifyImportLogPath, { force: true });
  configureTestEnv(mongoServer.getUri(), "music_library_spotify_import_test", serverBaseUrl(spotifyServer));
  loadSpotifyImportRuntime();
  if (spotifyState) {
    spotifyState.authorizeHits = 0;
    spotifyState.tokenHits = 0;
    spotifyState.tracksHits = 0;
    spotifyState.albumsHits = 0;
  }
});

test("guest cannot start or inspect Spotify imports", async () => {
  const server = app();

  const startResponse = await request(server).get("/api/spotify/import/start");
  assert.equal(startResponse.status, 401);

  const statusResponse = await request(server).get("/api/spotify/import/status");
  assert.equal(statusResponse.status, 401);
});

test("admin can import saved Spotify tracks and albums through OAuth callback without creating duplicates", async () => {
  const server = app();
  const agent = request.agent(server);

  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  await models.Track.create({
    url: "https://open.spotify.com/track/existing-track",
    thumbnail: "https://example.com/existing-track.jpg",
    type: "track",
    name: "Existing Track",
    artist: "Existing Artist",
    tags: ["keep-me"],
    source: "manual",
  });

  await models.Album.create({
    url: "https://open.spotify.com/album/existing-album",
    thumbnail: "https://example.com/existing-album.jpg",
    type: "album",
    name: "Existing Album",
    artist: "Existing Album Artist",
    tags: ["keep-me-too"],
    source: "manual",
  });

  const loginResponse = await agent
    .post("/api/auth/login")
    .send({ username: "admin", password: "secret-password" });
  assert.equal(loginResponse.status, 200);

  const startResponse = await agent.get("/api/spotify/import/start");
  assert.equal(startResponse.status, 200);
  assert.equal(typeof startResponse.body.authorizationUrl, "string");
  assert.match(startResponse.body.authorizationUrl, /^http:\/\/127\.0\.0\.1:\d+\/authorize\?/);

  const authorizationUrl = new URL(startResponse.body.authorizationUrl);
  const state = authorizationUrl.searchParams.get("state");
  assert.ok(state);
  assert.equal(authorizationUrl.searchParams.get("client_id"), "spotify-client-id");
  assert.equal(
    authorizationUrl.searchParams.get("redirect_uri"),
    "http://127.0.0.1:5000/api/spotify/import/callback",
  );
  assert.match(authorizationUrl.searchParams.get("scope") || "", /user-library-read/);

  const callbackResponse = await agent
    .get("/api/spotify/import/callback")
    .query({ code: "test-spotify-code", state });

  assert.equal(callbackResponse.status, 302);
  assert.equal(
    callbackResponse.headers.location,
    "http://127.0.0.1:4173/tracks?spotifyImport=done",
  );

  assert.equal(spotifyState.tokenHits, 1);
  assert.equal(spotifyState.tracksHits, 2);
  assert.equal(spotifyState.albumsHits, 1);

  const trackCount = await models.Track.countDocuments({});
  const albumCount = await models.Album.countDocuments({});
  assert.equal(trackCount, 3);
  assert.equal(albumCount, 2);

  const importedTrack = await models.Track.findOne({
    url: "https://open.spotify.com/track/imported-track-one",
  }).lean();
  assert.equal(importedTrack.name, "Imported Track One");
  assert.equal(importedTrack.album_name, "Album One");
  assert.equal(importedTrack.album_url, "https://open.spotify.com/album/imported-album-one");
  assert.equal(importedTrack.source, "spotify");

  const importedAlbum = await models.Album.findOne({
    url: "https://open.spotify.com/album/imported-album-three",
  }).lean();
  assert.equal(importedAlbum.name, "Imported Album Three");
  assert.equal(importedAlbum.source, "spotify");

  const preservedTrack = await models.Track.findOne({
    url: "https://open.spotify.com/track/existing-track",
  }).lean();
  assert.deepEqual(preservedTrack.tags, ["keep-me"]);
  assert.equal(preservedTrack.source, "manual");

  const statusResponse = await agent.get("/api/spotify/import/status");
  assert.equal(statusResponse.status, 200);
  assert.equal(statusResponse.body.status, "completed");
  assert.equal(statusResponse.body.tracks.created, 2);
  assert.equal(statusResponse.body.tracks.skipped, 1);
  assert.equal(statusResponse.body.albums.created, 1);
  assert.equal(statusResponse.body.albums.skipped, 1);

  const tracksApiResponse = await agent.get("/api/tracks");
  assert.equal(tracksApiResponse.status, 200);
  assert.equal(tracksApiResponse.body.total, 3);

  const albumsApiResponse = await agent.get("/api/albums");
  assert.equal(albumsApiResponse.status, 200);
  assert.equal(albumsApiResponse.body.total, 2);

  assert.equal(fs.existsSync(spotifyImportLogPath), false);
});

test("callback rejects invalid Spotify state instead of importing data", async () => {
  const server = app();
  const agent = request.agent(server);

  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  await agent
    .post("/api/auth/login")
    .send({ username: "admin", password: "secret-password" });

  await agent.get("/api/spotify/import/start");

  const callbackResponse = await agent
    .get("/api/spotify/import/callback")
    .query({ code: "test-spotify-code", state: "wrong-state" });

  assert.equal(callbackResponse.status, 400);
  assert.equal(callbackResponse.body.error, "Invalid Spotify OAuth state");
  assert.equal(await models.Track.countDocuments({}), 0);
  assert.equal(await models.Album.countDocuments({}), 0);
  assert.equal(fs.existsSync(spotifyImportLogPath), false);
});

test("debug-enabled Spotify import writes a persistent log file", async () => {
  configureTestEnv(
    mongoServer.getUri(),
    "music_library_spotify_import_test",
    serverBaseUrl(spotifyServer),
    { debug: true },
  );
  loadSpotifyImportRuntime();

  const server = app();
  const agent = request.agent(server);

  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  await agent
    .post("/api/auth/login")
    .send({ username: "admin", password: "secret-password" });

  const startResponse = await agent.get("/api/spotify/import/start");
  assert.equal(startResponse.status, 200);

  const authorizationUrl = new URL(startResponse.body.authorizationUrl);
  const state = authorizationUrl.searchParams.get("state");
  assert.ok(state);

  const callbackResponse = await agent
    .get("/api/spotify/import/callback")
    .query({ code: "test-spotify-code", state });

  assert.equal(callbackResponse.status, 302);
  assert.equal(fs.existsSync(spotifyImportLogPath), true);

  const logOutput = fs.readFileSync(spotifyImportLogPath, "utf8");
  assert.match(logOutput, /OAuth start requested by admin/);
  assert.match(logOutput, /Spotify token exchange succeeded/);
  assert.match(logOutput, /Track import summary:/);
  assert.match(logOutput, /Album import summary:/);
  assert.match(logOutput, /Import completed for admin/);
});
