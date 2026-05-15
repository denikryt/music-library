/**
 * Runtime-style state tests for the shared item preview model.
 *
 * The top-of-page hero block is shared by admin and guest screens, so the
 * data contract behind that layout must stay stable: title on the left,
 * artist label when available, cover detection, and Spotify embed detection.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Load the ESM preview helper from the client bundle context.
 */
async function loadItemPreviewModule() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "../client/src/utils/itemPreview.js"),
  ).href;

  return import(moduleUrl);
}

test("item preview model exposes title, artist, cover, and spotify embed state", async () => {
  const { buildItemPreviewModel } = await loadItemPreviewModule();

  const preview = buildItemPreviewModel({
    name: "Pascua de Ocurí",
    artist: "Bárbara Reynaga de Alvis",
    thumbnail: "https://example.com/art.jpg",
    url: "https://open.spotify.com/track/123",
  });

  assert.equal(preview.title, "Pascua de Ocurí");
  assert.equal(preview.artist, "Bárbara Reynaga de Alvis");
  assert.equal(preview.hasArtist, true);
  assert.equal(preview.hasCover, true);
  assert.equal(preview.hasSpotifyEmbed, true);
  assert.equal(preview.playerHeight, "152px");
  assert.match(preview.spotifyEmbedUrl, /open\.spotify\.com\/embed\/track\/123/);
});

test("empty item preview falls back to a stable placeholder title", async () => {
  const { buildItemPreviewModel } = await loadItemPreviewModule();

  const preview = buildItemPreviewModel({});

  assert.equal(preview.title, "Untitled item");
  assert.equal(preview.artist, "");
  assert.equal(preview.hasArtist, false);
  assert.equal(preview.hasCover, false);
  assert.equal(preview.hasSpotifyEmbed, false);
  assert.equal(preview.playerHeight, "152px");
});
