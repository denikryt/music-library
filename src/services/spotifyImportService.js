/**
 * Spotify library import orchestration.
 *
 * This service fetches saved tracks and albums from Spotify, normalizes the
 * vendor payload into the application's runtime schema, deduplicates by URL,
 * and persists new documents through the explicit repositories.
 */

const axios = require("axios");
const config = require("../../config.js");
const { TracksRepository } = require("../db/repositories/tracksRepository.js");
const { AlbumsRepository } = require("../db/repositories/albumsRepository.js");
const { spotifyImportLogger } = require("./spotifyImportLogger.js");

/**
 * Convert one Spotify-added-at value into a plain JavaScript Date or null.
 */
function parseAddedAt(addedAtValue) {
  if (!addedAtValue) {
    return null;
  }

  const parsed = new Date(addedAtValue);
  const time = parsed.getTime();
  return Number.isFinite(time) ? parsed : null;
}

/**
 * Flatten one Spotify artist list into the display string used by the app.
 */
function joinArtistNames(artists = []) {
  return artists
    .map((artist) => (artist && typeof artist.name === "string" ? artist.name.trim() : ""))
    .filter(Boolean)
    .join(", ");
}

/**
 * Normalize one saved Spotify track item into the current Track schema.
 */
function normalizeSavedTrack(item = {}) {
  const track = item.track || {};
  const album = track.album || {};
  const images = Array.isArray(album.images) ? album.images : [];

  return {
    url: track.external_urls?.spotify || "",
    thumbnail: images[0]?.url || "",
    type: track.type || "track",
    name: track.name || "Unknown",
    artist: joinArtistNames(track.artists),
    album_name: album.name || "Unknown",
    album_url: album.external_urls?.spotify || "",
    added_at: parseAddedAt(item.added_at),
    source: "spotify",
  };
}

/**
 * Normalize one saved Spotify album item into the current Album schema.
 */
function normalizeSavedAlbum(item = {}) {
  const album = item.album || {};
  const images = Array.isArray(album.images) ? album.images : [];

  return {
    url: album.external_urls?.spotify || "",
    thumbnail: images[0]?.url || "",
    type: album.type || "album",
    name: album.name || "Unknown",
    artist: joinArtistNames(album.artists),
    added_at: parseAddedAt(item.added_at),
    source: "spotify",
  };
}

/**
 * Create the Spotify import service over the configured API endpoint.
 */
function createSpotifyImportService({
  httpClient,
  tracksRepository = new TracksRepository(),
  albumsRepository = new AlbumsRepository(),
} = {}) {
  const client = httpClient || axios.create({
    baseURL: config.SPOTIFY_API_BASE_URL,
    timeout: 30_000,
  });

  /**
   * Normalize Spotify `next` URLs into request targets accepted by axios.
   *
   * The live API returns absolute URLs, but tests and future adapters may feed
   * relative paths. Resolving both forms here keeps pagination behavior stable.
   */
  function normalizeNextEndpoint(next) {
    if (!next || typeof next !== "string") {
      return null;
    }

    if (/^https?:\/\//i.test(next)) {
      return next;
    }

    return new URL(next, `${config.SPOTIFY_API_BASE_URL.replace(/\/+$/, "")}/`).toString();
  }

  /**
   * Fetch every page in one saved-library Spotify collection.
   *
   * Spotify returns `next` URLs; the service follows them directly so the
   * pagination behavior stays faithful to the vendor API.
   */
  async function fetchSavedCollection({ path, accessToken }) {
    const items = [];
    let endpoint = path;
    let pageCount = 0;

    while (endpoint) {
      pageCount += 1;
      spotifyImportLogger.info(`Fetching Spotify page ${pageCount}: ${endpoint}`);
      const { data } = await client.get(endpoint, {
        headers: {
          authorization: `Bearer ${accessToken}`,
        },
      });

      items.push(...(Array.isArray(data?.items) ? data.items : []));
      endpoint = normalizeNextEndpoint(data?.next);
    }

    spotifyImportLogger.info(`Fetched ${items.length} Spotify items from ${pageCount} page(s)`);

    return items;
  }

  /**
   * Persist one normalized collection while skipping duplicate URLs.
   */
  async function saveNormalizedItems({ items, findExistingByUrl, createItem }) {
    let created = 0;
    let skipped = 0;
    let invalid = 0;

    for (const item of items) {
      if (!item.url || !item.thumbnail) {
        skipped += 1;
        invalid += 1;
        continue;
      }

      // The import is intentionally idempotent by URL so existing curation is
      // preserved instead of being overwritten by vendor payload defaults.
      const existing = await findExistingByUrl(item.url);
      if (existing) {
        skipped += 1;
        continue;
      }

      await createItem(item);
      created += 1;
    }

    spotifyImportLogger.info(
      `Persistence summary: created=${created}, skipped=${skipped}, invalid=${invalid}`,
    );

    return { created, skipped };
  }

  /**
   * Import the current user's saved tracks and albums from Spotify.
   */
  async function importLibrary({ accessToken }) {
    spotifyImportLogger.info("Importing Spotify saved tracks and albums");
    const summary = {
      tracks: { created: 0, skipped: 0 },
      albums: { created: 0, skipped: 0 },
      errors: {},
    };

    try {
      const tracks = await fetchSavedCollection({
        path: "/me/tracks?limit=50",
        accessToken,
      });
      const normalizedTracks = tracks.map(normalizeSavedTrack);
      summary.tracks = await saveNormalizedItems({
        items: normalizedTracks,
        findExistingByUrl: (url) => tracksRepository.findByUrl(url),
        createItem: (item) => tracksRepository.createImportedTrack(item),
      });
      spotifyImportLogger.info(
        `Track import summary: created=${summary.tracks.created}, skipped=${summary.tracks.skipped}`,
      );
    } catch (error) {
      summary.errors.tracks = error?.message || "Failed to import Spotify tracks";
      spotifyImportLogger.error("Track import failed", error);
    }

    try {
      const albums = await fetchSavedCollection({
        path: "/me/albums?limit=50",
        accessToken,
      });
      const normalizedAlbums = albums.map(normalizeSavedAlbum);
      summary.albums = await saveNormalizedItems({
        items: normalizedAlbums,
        findExistingByUrl: (url) => albumsRepository.findByUrl(url),
        createItem: (item) => albumsRepository.createImportedAlbum(item),
      });
      spotifyImportLogger.info(
        `Album import summary: created=${summary.albums.created}, skipped=${summary.albums.skipped}`,
      );
    } catch (error) {
      summary.errors.albums = error?.message || "Failed to import Spotify albums";
      spotifyImportLogger.error("Album import failed", error);
    }

    spotifyImportLogger.info(
      `Final summary: tracks(created=${summary.tracks.created}, skipped=${summary.tracks.skipped}), `
      + `albums(created=${summary.albums.created}, skipped=${summary.albums.skipped}), `
      + `errors=${Object.keys(summary.errors).join(",") || "none"}`,
    );

    return summary;
  }

  return {
    fetchSavedCollection,
    importLibrary,
  };
}

const spotifyImportService = createSpotifyImportService();

module.exports = {
  createSpotifyImportService,
  normalizeSavedAlbum,
  normalizeSavedTrack,
  parseAddedAt,
  spotifyImportService,
};
