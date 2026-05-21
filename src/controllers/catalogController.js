/**
 * Catalog HTTP controller.
 *
 * This controller owns tracks, albums, and public catalog metadata endpoints.
 * It delegates filtering, shaping, and persistence to explicit services and
 * repositories so HTTP handlers stay narrow and predictable.
 */

const mongoose = require("mongoose");
const youtubeScraper = require("../../scripts/youtubeScraperTest.js");
const { TracksRepository } = require("../db/repositories/tracksRepository.js");
const { AlbumsRepository } = require("../db/repositories/albumsRepository.js");
const {
  applyTagFiltersToItems,
  buildCollectionApiResponse,
  collectUniqueTags,
  normalizeMutableItemPayload,
  parseTagFilters,
} = require("../services/catalogQueryService.js");

const tracksRepository = new TracksRepository();
const albumsRepository = new AlbumsRepository();

/**
 * Validate one Mongo id string before repository access.
 */
function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

const catalogController = {
  /**
   * Return the working track catalog.
   */
  async getTracks(req, res) {
    try {
      const { sort = "desc", type } = req.query;
      let items = await tracksRepository.listAll();

      if (type && type !== "track") {
        return res.json({ tracks: [], total: 0, page: 1 });
      }

      const filters = parseTagFilters(req.query);
      items = applyTagFiltersToItems(items, filters);
      return res.json(buildCollectionApiResponse({
        query: req.query,
        items,
        key: "tracks",
        sort,
      }));
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Return one explicit track document.
   */
  async getTrackById(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const document = await tracksRepository.findByIdLean(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(document);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Scrape and create one explicit track document.
   */
  async createTrack(req, res) {
    try {
      const { url } = req.body;
      if (!url) {
        return res.status(400).json({ error: "url is required" });
      }

      if (!youtubeScraper.browser) {
        await youtubeScraper.runBrowser();
      }
      const data = await youtubeScraper.scrapeData(url);
      if (!data) {
        return res.status(422).json({ error: "Failed to scrape URL" });
      }

      const existing = await tracksRepository.findByUrl(url);
      if (existing) {
        return res.status(409).json({ error: "Already exists", track: existing });
      }

      const document = await tracksRepository.create({ ...data, added_at: new Date() });
      return res.status(201).json(document);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Update one explicit track document.
   */
  async updateTrack(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const updatedDocument = await tracksRepository.updateTrackById(
        req.params.id,
        normalizeMutableItemPayload(req.body),
      );
      if (!updatedDocument) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(updatedDocument);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Delete one explicit track document.
   */
  async deleteTrack(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const deletedDocument = await tracksRepository.deleteTrackById(req.params.id);
      if (!deletedDocument) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json({ success: true });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Return the working album catalog.
   */
  async getAlbums(req, res) {
    try {
      const { sort = "desc" } = req.query;
      const filters = parseTagFilters(req.query);
      const items = applyTagFiltersToItems(await albumsRepository.listAll(), filters);

      return res.json(buildCollectionApiResponse({
        query: req.query,
        items,
        key: "albums",
        sort,
      }));
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Return one explicit album document.
   */
  async getAlbumById(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const document = await albumsRepository.findByIdLean(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(document);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Update one explicit album document.
   */
  async updateAlbum(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const updatedDocument = await albumsRepository.updateAlbumById(
        req.params.id,
        normalizeMutableItemPayload(req.body),
      );
      if (!updatedDocument) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json(updatedDocument);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Delete one explicit album document.
   */
  async deleteAlbum(req, res) {
    try {
      if (!isValidId(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const deletedDocument = await albumsRepository.deleteAlbumById(req.params.id);
      if (!deletedDocument) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.json({ success: true });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Return tags for one album URL.
   */
  async getAlbumTagsByUrl(req, res) {
    const rawUrl = req.query?.url;
    const albumUrl = typeof rawUrl === "string"
      ? rawUrl.trim()
      : rawUrl
        ? String(rawUrl).trim()
        : "";

    if (!albumUrl) {
      return res.status(400).json({
        success: false,
        message: "Album url is required.",
        tags: [],
      });
    }

    try {
      const album = await albumsRepository.findByUrl(albumUrl);
      if (!album) {
        return res.status(404).json({
          success: false,
          message: "Album not found.",
          tags: [],
        });
      }

      const tags = Array.isArray(album.tags)
        ? album.tags.filter((tag) => typeof tag === "string" && tag.trim()).map((tag) => tag.trim())
        : [];

      return res.json({ success: true, tags });
    } catch (error) {
      console.error(`Failed to fetch album tags for url ${albumUrl}:`, error);
      return res.status(500).json({
        success: false,
        message: "Failed to load album tags.",
        tags: [],
      });
    }
  },

  /**
   * Return the sorted shared tag list for tracks and albums.
   */
  async getAllTags(_req, res) {
    try {
      const tags = collectUniqueTags([
        ...(await tracksRepository.listTagArrays()),
        ...(await albumsRepository.listTagArrays()),
      ]);
      return res.json(tags);
    } catch (error) {
      console.error(error);
      return res.status(500).json([]);
    }
  },

  /**
   * Return distinct track artists for the artists view.
   */
  async getArtists(_req, res) {
    try {
      return res.json(await tracksRepository.listArtists());
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },
};

module.exports = {
  albumsRepository,
  catalogController,
  tracksRepository,
};
