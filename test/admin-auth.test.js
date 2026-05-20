/**
 * Runtime behavior tests for the admin-only auth layer.
 *
 * These tests exercise the real Express app with a temporary MongoDB instance.
 * They validate the API-only auth flow, SPA handoff, and write-route protection.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;
let app;
let authService;
let models;

/**
 * Reset process env for the temporary test app before modules are loaded.
 */
function configureTestEnv(uri, dbName) {
  process.env.MONGODB_URI = uri;
  process.env.MONGO_DB_NAME = dbName;
  process.env.MONGODB_COLLECTION_TRACKS = "tracks_test";
  process.env.MONGODB_COLLECTION_TRACKS_SPOTIFY = "tracks_spotify_legacy_test";
  process.env.MONGODB_COLLECTION_ALBUMS = "albums_test";
  process.env.MONGODB_COLLECTION_REVIEW = "review_test";
  process.env.SESSION_SECRET = "test-session-secret";
  process.env.NODE_ENV = "test";
  process.env.FRONTEND_DEV_ORIGIN = "http://127.0.0.1:4173";
}

test.before(async () => {
  mongoServer = await MongoMemoryServer.create();
  const dbName = "music_library_auth_test";
  configureTestEnv(mongoServer.getUri(), dbName);

  // Clear cached modules so the app picks up the test env variables.
  for (const modulePath of [
    "../config.js",
    "../src/models.js",
    "../src/app.js",
    "../src/auth/service.js",
  ]) {
    delete require.cache[require.resolve(modulePath)];
  }

  ({ createApp: app } = require("../src/app.js"));
  authService = require("../src/auth/service.js");
  models = require("../src/models.js");
});

test.after(async () => {
  await mongoose.disconnect().catch(() => {});
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test.beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});

test("browser navigation is handed off to the SPA frontend in non-production mode", async () => {
  const server = app();

  const publicResponse = await request(server).get("/tracks");
  assert.equal(publicResponse.status, 302);
  assert.equal(publicResponse.headers.location, "http://127.0.0.1:4173/tracks");

  const adminResponse = await request(server).get("/admin");
  assert.equal(adminResponse.status, 302);
  assert.equal(adminResponse.headers.location, "http://127.0.0.1:4173/admin");
});

test("admin login redirects straight into the working catalog instead of a dashboard page", async () => {
  const server = app();
  const agent = request.agent(server);

  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  const loginResponse = await agent
    .post("/api/auth/login")
    .send({ username: "admin", password: "secret-password" });

  assert.equal(loginResponse.status, 200);
  assert.equal(loginResponse.body.redirectPath, "/tracks");
});

test("legacy server-rendered asset routes are removed with the old frontend", async () => {
  const server = app();

  const response = await request(server).get("/css/form-style.css");
  assert.equal(response.status, 404);
});

test("guest receives 401 on protected API routes and database remains unchanged", async () => {
  const server = app();
  const response = await request(server)
    .put("/api/tracks/507f1f77bcf86cd799439011")
    .set("Accept", "application/json")
    .send({ name: "Blocked update" });

  assert.equal(response.status, 401);
  assert.equal(await models.Track.countDocuments({}), 0);
});

test("album API applies multi-tag filters for both guest and admin gallery consumers", async () => {
  const server = app();

  await models.Album.create([
    {
      url: "https://open.spotify.com/album/andes",
      thumbnail: "https://example.com/andes.jpg",
      type: "album",
      name: "Andes Collection",
      tags: ["Andean", "Bolivia"],
    },
    {
      url: "https://open.spotify.com/album/bolivia",
      thumbnail: "https://example.com/bolivia.jpg",
      type: "album",
      name: "Bolivia Only",
      tags: ["Bolivia"],
    },
  ]);

  const response = await request(server)
    .get("/api/albums")
    .query({ tags: ["Andean", "Bolivia"] });

  assert.equal(response.status, 200);
  assert.equal(response.body.total, 1);
  assert.equal(response.body.albums.length, 1);
  assert.equal(response.body.albums[0].name, "Andes Collection");
});

test("invalid API login is rejected without creating a session", async () => {
  const server = app();
  const agent = request.agent(server);

  const loginResponse = await agent
    .post("/api/auth/login")
    .send({ username: "missing-admin", password: "wrong-password" });

  assert.equal(loginResponse.status, 401);
  assert.equal(loginResponse.body.error, "Invalid username or password");

  const sessionResponse = await agent.get("/api/auth/session");
  assert.equal(sessionResponse.status, 200);
  assert.equal(sessionResponse.body.authenticated, false);
  assert.equal(sessionResponse.body.user, null);
});

test("admin can log in, use protected API routes, and loses access after logout", async () => {
  const server = app();
  const agent = request.agent(server);

  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  const track = await models.Track.create({
    url: "https://open.spotify.com/track/test-track",
    thumbnail: "https://example.com/thumb.jpg",
    type: "track",
    name: "Original",
  });

  const loginResponse = await agent
    .post("/api/auth/login")
    .send({ username: "admin", password: "secret-password" });

  assert.equal(loginResponse.status, 200);
  assert.equal(loginResponse.body.authenticated, true);
  assert.equal(loginResponse.body.user.username, "admin");
  assert.equal(loginResponse.body.redirectPath, "/tracks");

  const authenticatedSessionResponse = await agent.get("/api/auth/session");
  assert.equal(authenticatedSessionResponse.status, 200);
  assert.equal(authenticatedSessionResponse.body.authenticated, true);
  assert.equal(authenticatedSessionResponse.body.user.username, "admin");

  const updateResponse = await agent
    .put(`/api/tracks/${track._id}`)
    .set("Accept", "application/json")
    .send({ name: "Updated Name" });

  assert.equal(updateResponse.status, 200);
  assert.equal(updateResponse.body.name, "Updated Name");

  const updatedTrack = await models.Track.findById(track._id).lean();
  assert.equal(updatedTrack.name, "Updated Name");

  const logoutResponse = await agent.post("/api/auth/logout").send({});
  assert.equal(logoutResponse.status, 200);
  assert.equal(logoutResponse.body.authenticated, false);
  assert.equal(logoutResponse.body.redirectPath, "/login");

  const loggedOutSessionResponse = await agent.get("/api/auth/session");
  assert.equal(loggedOutSessionResponse.status, 200);
  assert.equal(loggedOutSessionResponse.body.authenticated, false);
  assert.equal(loggedOutSessionResponse.body.user, null);

  const blockedResponse = await agent
    .put(`/api/tracks/${track._id}`)
    .set("Accept", "application/json")
    .send({ name: "Blocked After Logout" });

  assert.equal(blockedResponse.status, 401);
});

test("create-admin bootstrap is idempotent", async () => {
  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });
  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  assert.equal(await models.User.countDocuments({}), 1);
});
