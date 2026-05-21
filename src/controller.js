const { Track, Album, Review } = require("./models.js");
const mongoose = require("mongoose");
const youtubeScraper = require("../scripts/youtubeScraperTest.js");
const DataBase = require("./db/database.js");
const config = require("../config.js");
const DiscordBot = require("../scripts/discord-bot-scripts.js");
require("dotenv").config();

class formController {
  constructor() {
    this.db = new DataBase(config.MONGO_DB_NAME);
    this.db.connect();
    this.discordBot = null;

    const discordToken = process.env.DISCORD_BOT_TOKEN;
    const discordGuildId = process.env.DISCORD_GUILD_ID;

    if (discordToken && discordGuildId) {
      try {
        this.discordBot = new DiscordBot({ token: discordToken, guildId: discordGuildId });
      } catch (err) {
        console.warn("Failed to initialize DiscordBot:", err.message);
      }
    } else {
      console.warn("Discord integration disabled: missing DISCORD_BOT_TOKEN or DISCORD_GUILD_ID.");
    }
  }

  sortItemsByAddedAt = (items, order = "desc") => {
    if (!Array.isArray(items)) {
      return [];
    }

    const normalizedOrder = order === "asc" ? "asc" : "desc";
    const copy = items.slice();

    copy.sort((a, b) => {
      const tsA = this.extractTimestamp(a?.added_at);
      const tsB = this.extractTimestamp(b?.added_at);

      if (tsA === tsB) {
        const idA = a?._id ? String(a._id) : "";
        const idB = b?._id ? String(b._id) : "";
        return normalizedOrder === "asc" ? idA.localeCompare(idB) : idB.localeCompare(idA);
      }

      if (tsA === null) {
        return 1;
      }

      if (tsB === null) {
        return -1;
      }

      return normalizedOrder === "asc" ? tsA - tsB : tsB - tsA;
    });

    return copy;
  }

  extractTimestamp = (value) => {
    if (!value) {
      return null;
    }
    const date = new Date(value);
    const time = date.getTime();
    return Number.isFinite(time) ? time : null;
  }

  parseTagFilters = (req) => {
    const raw = req?.query?.tags;
    let tags = [];
    if (Array.isArray(raw)) {
      tags = raw;
    } else if (typeof raw === "string" && raw.length) {
      tags = [raw];
    }

    const normalizedTags = Array.from(
      new Set(
        tags
          .map(tag => (typeof tag === "string" ? tag.trim() : ""))
          .filter(Boolean)
      )
    );

    const untaggedParam = req?.query?.untagged;
    const includeUntagged = (
      untaggedParam === true ||
      untaggedParam === "true" ||
      untaggedParam === "1"
    );

    return {
      tags: normalizedTags,
      includeUntagged,
    };
  }

  normalizeItemTags = (item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const arrayTags = Array.isArray(item.tags) ? item.tags : [];
    const normalized = arrayTags
      .map(tag => {
        if (tag === undefined || tag === null) {
          return "";
        }
        return String(tag).trim();
      })
      .filter(Boolean);

    if (!normalized.length && typeof item.tag === "string") {
      const fallback = item.tag.trim();
      if (fallback) {
        normalized.push(fallback);
      }
    }

    return normalized;
  }

  applyTagFiltersToItems = (items, filters) => {
    if (!filters || (!filters.tags.length && !filters.includeUntagged)) {
      return items;
    }

    const list = Array.isArray(items) ? items : [];
    return list.filter(item => {
      const tags = this.normalizeItemTags(item);
      const isUntagged = tags.length === 0;
      const hasAllSelectedTags = filters.tags.length
        ? filters.tags.every(tag => tags.includes(tag))
        : false;

      if (filters.tags.length && filters.includeUntagged) {
        return isUntagged || hasAllSelectedTags;
      }
      if (filters.tags.length) {
        return hasAllSelectedTags;
      }
      return filters.includeUntagged ? isUntagged : true;
    });
  }

  isItemPublished = (item) => {
    if (!item || typeof item !== "object") {
      return false;
    }
    return Boolean(
      (item.published || item.Published) ||
      item.discordThreadId ||
      item.discordThreadUrl
    );
  }

  attachPublishedFlag = (items) => {
    if (!Array.isArray(items)) {
      return [];
    }
    return items.map(item => ({
      ...item,
      isPublished: this.isItemPublished(item),
    }));
  }

  /**
   * Build a paginated JSON payload for one collection-oriented API response.
   *
   * Tracks, albums, and review should share the same sorting and pagination
   * semantics so the client stores can stay structurally aligned.
   */
  buildCollectionApiResponse = ({ req, items, key, sort = "desc" }) => {
    const pageSize = 50;
    const sortedItems = this.sortItemsByAddedAt(items, sort === "asc" ? "asc" : "desc");
    const total = sortedItems.length;
    const pageNum = Math.max(1, parseInt(req?.query?.page, 10) || 1);
    const pageItems = sortedItems.slice((pageNum - 1) * pageSize, pageNum * pageSize);

    return {
      [key]: pageItems,
      total,
      page: pageNum,
    };
  }

  /**
   * Normalize incoming mutable payload fields before persistence.
   *
   * Review and collection-specific update handlers need the same tag parsing so
   * the backend accepts both raw arrays and comma-delimited inputs.
   */
  normalizeMutableItemPayload = (rawData) => {
    const data = { ...rawData };
    if (typeof data.tags === "string") {
      data.tags = data.tags.split(",").map(t => t.trim()).filter(Boolean);
    }
    return data;
  }

  /**
   * Convert a review queue document into a plain payload suitable for the
   * target working collection.
   *
   * Approval must strip queue-only fields and force the destination `type`
   * because the target collections should never keep review metadata.
   */
  buildApprovedItemPayload = (reviewDoc, targetType) => {
    const sourceDoc = typeof reviewDoc?.toObject === "function"
      ? reviewDoc.toObject()
      : { ...(reviewDoc || {}) };

    delete sourceDoc._id;
    delete sourceDoc.__v;
    delete sourceDoc.review_required;
    delete sourceDoc.review_status;
    delete sourceDoc.review_notes;

    return {
      ...sourceDoc,
      type: targetType,
      review_required: undefined,
      review_status: undefined,
      review_notes: undefined,
    };
  }

  /**
   * Approve one review item into its target collection and remove it from the
   * queue regardless of whether the target already contains the same URL.
   */
  approveReviewItem = async ({ id, targetType }) => {
    const reviewDoc = await this.db.reviewModel.findById(id);
    if (!reviewDoc) {
      return { status: "missing" };
    }

    const targetModel = targetType === "album" ? this.db.albumModel : this.db.trackModel;
    const reviewUrl = typeof reviewDoc.url === "string" ? reviewDoc.url.trim() : "";

    if (reviewUrl) {
      const duplicate = await targetModel.findOne({ url: reviewUrl }).lean();
      if (duplicate) {
        await this.db.reviewModel.findByIdAndDelete(id);
        return {
          status: "duplicate-removed",
          targetType,
          duplicateId: String(duplicate._id),
        };
      }
    }

    const payload = this.buildApprovedItemPayload(reviewDoc, targetType);
    const created = await targetModel.create(payload);
    await this.db.reviewModel.findByIdAndDelete(id);

    return {
      status: "approved",
      targetType,
      createdId: String(created._id),
    };
  }

  getAllTags = async (req, res) => {
    try {
      const tracks = await this.db.trackModel.find({}, { tags: 1 }).lean();
      const albums = await this.db.albumModel.find({}, { tags: 1 }).lean();
      const tags = new Set();
      [...tracks, ...albums].forEach(item => {
        (item.tags || []).forEach(tag => tags.add(tag));
      });
      res.json([...tags]);
    } catch (e) {
      console.error(e);
      res.status(500).json([]);
    }
  }

  getAlbumTagsByUrl = async (req, res) => {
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
      const album = await Album.findOne({ url: albumUrl }, { tags: 1 }).lean();
      if (!album) {
        return res.status(404).json({
          success: false,
          message: "Album not found.",
          tags: [],
        });
      }

      const tags = Array.isArray(album.tags)
        ? album.tags.filter(tag => typeof tag === "string" && tag.trim()).map(tag => tag.trim())
        : [];

      return res.json({
        success: true,
        tags,
      });
    } catch (err) {
      console.error(`Failed to fetch album tags for url ${albumUrl}:`, err);
      return res.status(500).json({
        success: false,
        message: "Failed to load album tags.",
        tags: [],
      });
    }
  }


// ---------------------- //
  getForumChannelsSafe = async () => {
    if (!this.discordBot) {
      return [];
    }
    try {
      return await this.discordBot.getForumChannels();
    } catch (err) {
      console.error("Failed to fetch Discord forum channels:", err.message);
      return [];
    }
  }

  getForumChannelTags = async (req, res) => {
    const { channelId } = req.params;

    if (!channelId) {
      return res.status(400).json({ tags: [] });
    }

    if (!this.discordBot) {
      return res.json({ tags: [] });
    }

    try {
      const tags = await this.discordBot.getAvailableChannelTags(channelId);
      res.json({ tags });
    } catch (err) {
      console.error(`Failed to fetch Discord tags for channel ${channelId}:`, err.message);
      res.status(500).json({ tags: [] });
    }
  }

  getThreadTags = async (req, res) => {
    const { threadId } = req.params;
    const channelId = (req.query?.channelId || "").trim();

    if (!threadId) {
      return res.status(400).json({ tags: [] });
    }

    if (!this.discordBot) {
      return res.json({ tags: [] });
    }

    try {
      const tags = await this.discordBot.getThreadTags(threadId, { channelId });
      res.json({ tags });
    } catch (err) {
      console.error(`Failed to fetch Discord tags for thread ${threadId}:`, err.message);
      res.status(500).json({ tags: [] });
    }
  }

  handleDiscordChannelDeletion = async (req, res) => {
    const rawChannelId = req.body?.channelId;
    const channelId = typeof rawChannelId === "string"
      ? rawChannelId.trim()
      : rawChannelId
        ? String(rawChannelId)
        : "";

    if (!channelId) {
      return res.status(400).json({
        success: false,
        message: "channelId is required.",
      });
    }

    const resetPayload = {
      discordChannelId: "",
      discordThreadId: "",
      discordThreadUrl: "",
      published: false,
    };

    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    try {
      const operations = [
        { type: "track", model: Track },
        { type: "album", model: Album },
      ];

      const updateQueue = [];
      let totalModified = 0;
      let totalMatched = 0;

      for (const { model, type } of operations) {
        const docs = await model
          .find({ discordChannelId: channelId })
          .select({ _id: 1 })
          .lean();

        if (!docs.length) {
          continue;
        }

        totalMatched += docs.length;
        updateQueue.push(...docs.map(doc => ({ model, type, id: doc._id })));
      }

      for (let index = 0; index < updateQueue.length; index++) {
        const { model, type, id } = updateQueue[index];
        try {
          await model.updateOne(
            { _id: id },
            { $set: resetPayload },
          );
          totalModified += 1;
          console.log(`Cleared Discord metadata for ${type} ${id} with deleted channel ${channelId}`);
        } catch (updateErr) {
          console.error(`Failed to clear Discord metadata for ${type} ${id} with channel ${channelId}:`, updateErr);
        }

        if (index < updateQueue.length - 1) {
          await delay(1000);
        }
      }

      if (totalModified === 0) {
        return res.status(404).json({
          success: false,
          message: `No items found with discordChannelId ${channelId}`,
        });
      }

      return res.json({
        success: true,
        clearedCount: totalModified,
        matchedCount: totalMatched,
      });
    } catch (err) {
      console.error(`Failed to clear Discord metadata for channel ${channelId}:`, err);
      return res.status(500).json({
        success: false,
        message: "Internal server error while clearing Discord metadata for channel.",
      });
    }
  }

  handleDiscordThreadDeletion = async (req, res) => {
    const rawThreadId = req.body?.threadId;
    const threadId = typeof rawThreadId === "string"
      ? rawThreadId.trim()
      : rawThreadId
        ? String(rawThreadId)
        : "";

    if (!threadId) {
      return res.status(400).json({
        success: false,
        message: "threadId is required.",
      });
    }

    const resetPayload = {
      discordChannelId: "",
      discordThreadId: "",
      discordThreadUrl: "",
      published: false,
    };

    try {
      const operations = [
        { type: "track", model: Track },
        { type: "album", model: Album },
      ];

      let totalModified = 0;
      for (const { model, type } of operations) {
        const result = await model.updateMany(
          { discordThreadId: threadId },
          { $set: resetPayload },
        );
        if (result?.modifiedCount) {
          totalModified += result.modifiedCount;
          console.log(`Cleared Discord metadata for ${result.modifiedCount} ${type}(s) with thread ${threadId}`);
        }
      }

      if (totalModified === 0) {
        return res.status(404).json({
          success: false,
          message: `No items found with discordThreadId ${threadId}`,
        });
      }

      return res.json({
        success: true,
        clearedCount: totalModified,
      });
    } catch (err) {
      console.error(`Failed to clear Discord metadata for thread ${threadId}:`, err);
      return res.status(500).json({
        success: false,
        message: "Internal server error while clearing Discord metadata.",
      });
    }
  }

  // ─── REST API ───────────────────────────────────────────────── //

  apiGetTracks = async (req, res) => {
    try {
      const { page = 1, sort = 'desc', tags, type } = req.query;
      let items = await this.db.getAllTracks();

      if (type && type !== 'track') {
        return res.json({ tracks: [], total: 0, page: 1 });
      }

      if (tags) {
        const tagList = tags.split(',').map(t => t.trim()).filter(Boolean);
        if (tagList.length) {
          items = items.filter(item =>
            tagList.every(tag => (item.tags || []).includes(tag))
          );
        }
      }

      res.json(this.buildCollectionApiResponse({
        req,
        items,
        key: "tracks",
        sort,
      }));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiGetTrackById = async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ error: 'Not found' });
      }
      const doc = await this.db.trackModel.findById(req.params.id).lean();
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiCreateTrack = async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) return res.status(400).json({ error: 'url is required' });

      if (!youtubeScraper.browser) await youtubeScraper.runBrowser();
      const data = await youtubeScraper.scrapeData(url);
      if (!data) return res.status(422).json({ error: 'Failed to scrape URL' });

      const { Track } = require('./models.js');
      const existing = await Track.findOne({ url }).lean();
      if (existing) return res.status(409).json({ error: 'Already exists', track: existing });

      const doc = await Track.create({ ...data, added_at: new Date() });
      res.status(201).json(doc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiUpdateTrack = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: 'Not found' });
      }

      const data = this.normalizeMutableItemPayload(req.body);

      const { updatedDoc } = await this.db.updateById(id, data);
      res.json(updatedDoc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiDeleteTrack = async (req, res) => {
    try {
      const { id } = req.params;
      const { Track, Album } = require('./models.js');

      let deleted = await Track.findByIdAndDelete(id);
      if (!deleted) deleted = await Album.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ error: 'Not found' });

      res.json({ success: true });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiGetAlbums = async (req, res) => {
    try {
      const { sort = 'desc' } = req.query;
      const filters = this.parseTagFilters(req);
      let items = await this.db.getAllAlbums();

      // Album gallery and album table reuse the same tag-filter semantics as
      // tracks so guest and admin users can pivot on shared taxonomy.
      items = this.applyTagFiltersToItems(items, filters);
      res.json(this.buildCollectionApiResponse({
        req,
        items,
        key: "albums",
        sort,
      }));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiGetAlbumById = async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ error: 'Not found' });
      }
      const doc = await this.db.albumModel.findById(req.params.id).lean();
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiUpdateAlbum = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: 'Not found' });
      }

      const data = this.normalizeMutableItemPayload(req.body);

      const { updatedDoc } = await this.db.updateById(id, data);
      res.json(updatedDoc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiDeleteAlbum = async (req, res) => {
    try {
      const { Album } = require('./models.js');
      const deleted = await Album.findByIdAndDelete(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Not found' });
      res.json({ success: true });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Return the review queue with the same paging and tag-filter semantics as
   * the working track and album collections.
   */
  apiGetReview = async (req, res) => {
    try {
      const { sort = "desc" } = req.query;
      const filters = this.parseTagFilters(req);
      let items = await this.db.getAllReview();

      items = this.applyTagFiltersToItems(items, filters);
      res.json(this.buildCollectionApiResponse({
        req,
        items,
        key: "review",
        sort,
      }));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Server error" });
    }
  }

  /**
   * Return one review item from the dedicated review collection only.
   */
  apiGetReviewById = async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ error: "Not found" });
      }
      const doc = await this.db.findReviewById(req.params.id);
      if (!doc) return res.status(404).json({ error: "Not found" });
      res.json(doc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Server error" });
    }
  }

  /**
   * Persist changes to one review item without writing into tracks or albums.
   */
  apiUpdateReview = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const data = this.normalizeMutableItemPayload(req.body);
      const updatedDoc = await this.db.updateReviewById(id, data);
      if (!updatedDoc) {
        return res.status(404).json({ error: "Not found" });
      }
      res.json(updatedDoc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Server error" });
    }
  }

  /**
   * Approve one review item into the working tracks collection.
   */
  apiApproveReviewAsTrack = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const result = await this.approveReviewItem({ id, targetType: "track" });
      if (result.status === "missing") {
        return res.status(404).json({ error: "Not found" });
      }

      res.json(result);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Server error" });
    }
  }

  /**
   * Approve one review item into the working albums collection.
   */
  apiApproveReviewAsAlbum = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Not found" });
      }

      const result = await this.approveReviewItem({ id, targetType: "album" });
      if (result.status === "missing") {
        return res.status(404).json({ error: "Not found" });
      }

      res.json(result);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Server error" });
    }
  }

  apiGetItemById = async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ error: 'Not found' });
      }
      const doc = await this.db.findById(new mongoose.Types.ObjectId(req.params.id));
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiUpdateItem = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: 'Not found' });
      }

      // Keep the generic item update path limited to confirmed collections.
      // Review now has its own explicit endpoint and should not mutate through
      // the shared fallback route because that would hide collection bugs.
      const reviewDoc = await this.db.findReviewById(id);
      if (reviewDoc) {
        return res.status(409).json({ error: 'Use the review update endpoint for review items' });
      }

      const data = this.normalizeMutableItemPayload(req.body);
      const { updatedDoc } = await this.db.updateById(id, data);
      res.json(updatedDoc);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiGetArtists = async (req, res) => {
    try {
      const { Track } = require('./models.js');
      let artists = await Track.distinct('artist');
      artists = artists.filter(a => a && a.trim()).sort();
      res.json(artists);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiGetDiscordChannels = async (_req, res) => {
    try {
      const channels = await this.getForumChannelsSafe();
      res.json(channels);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  }

  apiPublishDiscord = async (req, res) => {
    if (!this.discordBot) {
      return res.status(503).json({ error: 'Discord integration is not configured' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Not found' });
    }

    const item = await this.db.findById(new mongoose.Types.ObjectId(id));
    if (!item) return res.status(404).json({ error: 'Not found' });

    const { channel, tags = [] } = req.body;
    if (!channel) return res.status(400).json({ error: 'channel is required' });

    const thumbnailUrl = (item.thumbnail || '').trim();
    const title = (item.name || '').trim();
    if (!thumbnailUrl) return res.status(400).json({ error: 'Item has no thumbnail' });
    if (!title) return res.status(400).json({ error: 'Item has no title' });

    try {
      const { thread } = await this.discordBot.createForumPost({
        channelId: channel,
        title,
        content: thumbnailUrl,
        tags,
        createMissingTags: true,
      });

      if (thread?.id && item.url) {
        await this.discordBot.sendThreadMessage(thread.id, item.url);
      }

      const threadUrl = thread?.id
        ? `https://discord.com/channels/${this.discordBot.guildId}/${thread.id}`
        : '';

      await this.db.updateById(item._id, {
        discordChannelId: channel,
        discordThreadId: thread?.id || '',
        discordThreadUrl: threadUrl,
        published: true,
      });

      res.json({ success: true, threadUrl, threadId: thread?.id });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Failed to publish to Discord' });
    }
  }

}

module.exports = new formController();
