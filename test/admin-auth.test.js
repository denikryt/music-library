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
const { createTestMongoServer } = require("./helpers/testMongoServer.js");

let mongoServer;
let app;
let authService;
let models;

/**
 * Clear cached modules so env-sensitive boot code is rebuilt for each mode.
 */
function clearAppModuleCache() {
  for (const modulePath of [
    "../config.js",
    "../src/models.js",
    "../src/app.js",
    "../src/auth/service.js",
    "../src/auth/middleware.js",
  ]) {
    delete require.cache[require.resolve(modulePath)];
  }
}

/**
 * Reset process env for the temporary test app before modules are loaded.
 */
function configureTestEnv(uri, dbName) {
  process.env.MONGODB_URI = uri;
  process.env.MONGO_DB_NAME = dbName;
  process.env.MONGODB_COLLECTION_TRACKS = "tracks_test";
  process.env.MONGODB_COLLECTION_ALBUMS = "albums_test";
  process.env.MONGODB_COLLECTION_REVIEW = "review_test";
  process.env.SESSION_SECRET = "test-session-secret";
  process.env.NODE_ENV = "test";
  process.env.FRONTEND_DEV_ORIGIN = "http://127.0.0.1:4173";
}

test.before(async () => {
  mongoServer = await createTestMongoServer();
  const dbName = "music_library_auth_test";
  configureTestEnv(mongoServer.getUri(), dbName);
  clearAppModuleCache();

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

test("production-mode localhost login persists the session over plain http", async () => {
  const dbName = "music_library_auth_test";
  configureTestEnv(mongoServer.getUri(), dbName);
  process.env.NODE_ENV = "production";
  clearAppModuleCache();

  const { createApp } = require("../src/app.js");
  const productionAuthService = require("../src/auth/service.js");
  const server = createApp();
  const agent = request.agent(server);

  await productionAuthService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  const loginResponse = await agent
    .post("/api/auth/login")
    .send({ username: "admin", password: "secret-password" });

  assert.equal(loginResponse.status, 200);

  const protectedResponse = await agent.get("/api/spotify/import/start");
  assert.equal(protectedResponse.status, 200);
  assert.equal(typeof protectedResponse.body.authorizationUrl, "string");

  configureTestEnv(mongoServer.getUri(), dbName);
  clearAppModuleCache();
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

test("admin can read, update, and approve review items through the dedicated review API", async () => {
  const server = app();
  const agent = request.agent(server);

  await authService.createAdmin({
    username: "admin",
    password: "secret-password",
  });

  const reviewTrack = await models.Review.create({
    url: "https://youtube.example.com/watch?v=review-track",
    thumbnail: "https://example.com/review-track.jpg",
    type: "track",
    name: "Pending Review Track",
    artist: "Pending Artist",
    tags: ["Andean", "Bolivia"],
    review_required: true,
    review_status: "pending",
    source: "youtube",
  });

  const reviewAlbum = await models.Review.create({
    url: "https://youtube.example.com/playlist?list=review-album",
    thumbnail: "https://example.com/review-album.jpg",
    type: "album",
    name: "Pending Review Album",
    artist: "Pending Album Artist",
    tags: ["Folk"],
    review_required: true,
    review_status: "pending",
    source: "youtube",
  });

  const duplicateReviewTrack = await models.Review.create({
    url: "https://youtube.example.com/watch?v=duplicate-review-track",
    thumbnail: "https://example.com/duplicate-review-track.jpg",
    type: "track",
    name: "Duplicate Review Track",
    artist: "Duplicate Artist",
    review_required: true,
    review_status: "pending",
    source: "youtube",
  });

  await models.Track.create({
    url: "https://youtube.example.com/watch?v=duplicate-review-track",
    thumbnail: "https://example.com/existing-track.jpg",
    type: "track",
    name: "Existing Track",
    artist: "Existing Artist",
  });

  const duplicateReviewAlbum = await models.Review.create({
    url: "https://youtube.example.com/playlist?list=duplicate-review-album",
    thumbnail: "https://example.com/duplicate-review-album.jpg",
    type: "album",
    name: "Duplicate Review Album",
    artist: "Duplicate Album Artist",
    review_required: true,
    review_status: "pending",
    source: "youtube",
  });

  await models.Album.create({
    url: "https://youtube.example.com/playlist?list=duplicate-review-album",
    thumbnail: "https://example.com/existing-album.jpg",
    type: "album",
    name: "Existing Album",
    artist: "Existing Album Artist",
  });

  const publicListResponse = await agent
    .get("/api/review")
    .query({ tags: ["Andean", "Bolivia"] });
  assert.equal(publicListResponse.status, 200);
  assert.equal(publicListResponse.body.total, 1);
  assert.equal(publicListResponse.body.review[0]._id, String(reviewTrack._id));

  const publicItemResponse = await agent.get(`/api/review/${reviewTrack._id}`);
  assert.equal(publicItemResponse.status, 200);
  assert.equal(publicItemResponse.body.name, "Pending Review Track");

  const guestUpdateResponse = await agent
    .put(`/api/review/${reviewTrack._id}`)
    .send({ name: "Blocked Guest Review Update" });
  assert.equal(guestUpdateResponse.status, 401);

  const guestApproveResponse = await agent
    .post(`/api/review/${reviewTrack._id}/approve-track`)
    .send({});
  assert.equal(guestApproveResponse.status, 401);

  const loginResponse = await agent
    .post("/api/auth/login")
    .send({ username: "admin", password: "secret-password" });

  assert.equal(loginResponse.status, 200);

  const listResponse = await agent
    .get("/api/review")
    .query({ tags: ["Andean", "Bolivia"] });

  assert.equal(listResponse.status, 200);
  assert.equal(listResponse.body.total, 1);
  assert.equal(listResponse.body.review.length, 1);
  assert.equal(listResponse.body.review[0]._id, String(reviewTrack._id));

  const itemResponse = await agent.get(`/api/review/${reviewTrack._id}`);
  assert.equal(itemResponse.status, 200);
  assert.equal(itemResponse.body.name, "Pending Review Track");
  assert.equal(itemResponse.body.review_required, true);

  const updateResponse = await agent
    .put(`/api/review/${reviewTrack._id}`)
    .send({ name: "Updated Review Track", tags: ["Andean"] });

  assert.equal(updateResponse.status, 200);
  assert.equal(updateResponse.body.name, "Updated Review Track");
  assert.deepEqual(updateResponse.body.tags, ["Andean"]);

  const genericUpdateResponse = await agent
    .put(`/api/items/${reviewTrack._id}`)
    .send({ name: "Wrong Generic Review Update" });
  assert.equal(genericUpdateResponse.status, 404);

  const unchangedTracksCount = await models.Track.countDocuments({
    name: "Updated Review Track",
  });
  assert.equal(unchangedTracksCount, 0);

  const approveTrackResponse = await agent.post(`/api/review/${reviewTrack._id}/approve-track`).send({});
  assert.equal(approveTrackResponse.status, 200);
  assert.equal(approveTrackResponse.body.status, "approved");
  assert.equal(await models.Review.countDocuments({ _id: reviewTrack._id }), 0);
  assert.equal(await models.Track.countDocuments({ url: reviewTrack.url }), 1);

  const approveAlbumResponse = await agent.post(`/api/review/${reviewAlbum._id}/approve-album`).send({});
  assert.equal(approveAlbumResponse.status, 200);
  assert.equal(approveAlbumResponse.body.status, "approved");
  assert.equal(await models.Review.countDocuments({ _id: reviewAlbum._id }), 0);
  assert.equal(await models.Album.countDocuments({ url: reviewAlbum.url }), 1);

  const duplicateTrackApproveResponse = await agent
    .post(`/api/review/${duplicateReviewTrack._id}/approve-track`)
    .send({});
  assert.equal(duplicateTrackApproveResponse.status, 200);
  assert.equal(duplicateTrackApproveResponse.body.status, "duplicate-removed");
  assert.equal(await models.Review.countDocuments({ _id: duplicateReviewTrack._id }), 0);
  assert.equal(await models.Track.countDocuments({ url: duplicateReviewTrack.url }), 1);

  const duplicateAlbumApproveResponse = await agent
    .post(`/api/review/${duplicateReviewAlbum._id}/approve-album`)
    .send({});
  assert.equal(duplicateAlbumApproveResponse.status, 200);
  assert.equal(duplicateAlbumApproveResponse.body.status, "duplicate-removed");
  assert.equal(await models.Review.countDocuments({ _id: duplicateReviewAlbum._id }), 0);
  assert.equal(await models.Album.countDocuments({ url: duplicateReviewAlbum.url }), 1);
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

test("shared item API routes are removed after callers migrate to collection-aware endpoints", async () => {
  const server = app();

  const getResponse = await request(server).get("/api/items/507f1f77bcf86cd799439011");
  assert.equal(getResponse.status, 404);

  const putResponse = await request(server)
    .put("/api/items/507f1f77bcf86cd799439011")
    .send({ name: "Should not exist" });
  assert.equal(putResponse.status, 404);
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
