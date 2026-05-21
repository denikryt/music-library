const { Track, Album, Review } = require("./models.js");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const puppeteer = require("puppeteer");
const { URLSearchParams } = require("url");
const youtubeScraper = require("../scripts/youtubeScraperTest.js");
const DataBase = require("./db/database.js");
const config = require("../config.js");
const DiscordBot = require("../scripts/discord-bot-scripts.js");
require('dotenv').config();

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

  /**
   * Distinguish protected admin pages from the public read-only storefront.
   */
  isAdminViewRequest(req) {
    return Boolean(req && req.adminView);
  }

  /**
   * Detect whether a write request came from the protected admin HTML flow.
   */
  isAdminMutationRequest(req) {
    return Boolean(req && typeof req.originalUrl === "string" && req.originalUrl.startsWith("/admin/"));
  }

  /**
   * Build route paths for either the public storefront or the admin zone.
   * Shared templates use this to avoid leaking edit links into guest pages.
   */
  buildViewPaths(item, req) {
    const isAdminView = this.isAdminViewRequest(req);
    const fallback = isAdminView
      ? {
        listViewPath: "/admin/list/tracks",
        galleryViewPath: "/admin/tracks",
        tracksNavPath: "/admin/tracks",
        albumsNavPath: "/admin/albums",
      }
      : {
        listViewPath: "/list/tracks",
        galleryViewPath: "/tracks",
        tracksNavPath: "/tracks",
        albumsNavPath: "/albums",
      };

    if (!item || typeof item !== "object") {
      return fallback;
    }

    const rawType = (item.type || "").toString().toLowerCase();
    const normalizedType = rawType.includes("album") ? "albums" : "tracks";
    const prefix = isAdminView ? "/admin" : "";

    return {
      listViewPath: `${prefix}/list/${normalizedType}`,
      galleryViewPath: `${prefix}/${normalizedType}`,
      tracksNavPath: `${prefix}/tracks`,
      albumsNavPath: `${prefix}/albums`,
      editPath: `${prefix}/edit/${item._id}`,
      postMessagePath: `${prefix}/post_message/${item._id}`,
      updatePath: `${prefix}/update/${item._id}`,
      deletePath: `${prefix}/delete/${item._id}`,
    };
  }

  resolveNavPaths(item) {
    const fallback = {
      listViewPath: "/list/tracks",
      galleryViewPath: "/tracks",
      tracksNavPath: "/tracks",
      albumsNavPath: "/albums",
    };

    if (!item || typeof item !== "object") {
      return fallback;
    }

    const rawType = (item.type || "").toString().toLowerCase();
    const normalizedType = rawType.includes("album") ? "albums" : "tracks";

    return {
      listViewPath: `/list/${normalizedType}`,
      galleryViewPath: `/${normalizedType}`,
      tracksNavPath: "/tracks",
      albumsNavPath: "/albums",
    };
  }

  getEntityLabel(item) {
    const rawType = (item && item.type ? String(item.type) : "").toLowerCase();
    if (rawType.includes("album")) {
      return "Albums";
    }
    if (rawType.includes("track")) {
      return "Tracks";
    }
    return "Items";
  }

  isAlbumType(item) {
    const rawType = item?.type;
    const normalized = typeof rawType === "string"
      ? rawType.toLowerCase()
      : String(rawType || "").toLowerCase();
    return normalized.includes("album");
  }

  buildPagination = (items, req) => {
    const addedSortOrder = this.getAddedSortOrder(req);
    const list = this.sortItemsByAddedAt(items, addedSortOrder);

    const pageSize = 50;
    const totalItems = list.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    let page = parseInt(req.query.page, 10) || 1;

    if (isNaN(page) || page < 1) page = 1;
    if (page > totalPages) page = totalPages;

    const start = (page - 1) * pageSize;
    const pageItems = list.slice(start, start + pageSize);

    const { page: _ignoredPage, format: _ignoredFormat, ...restQuery } = req.query || {};
    const baseQuery = Object.entries(restQuery)
      .flatMap(([key, value]) => {
        if (Array.isArray(value)) {
          return value.map(v => `${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
        }
        if (value === undefined || value === null || value === "") {
          return [];
        }
        return `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
      })
      .join("&");

    const pageUrlPrefix = baseQuery.length
      ? `${req.path}?${baseQuery}&`
      : `${req.path}?`;

    return {
      pageItems,
      pagination: {
        currentPage: page,
        totalPages,
        hasPrev: page > 1,
        hasNext: page < totalPages,
        prevPage: Math.max(1, page - 1),
        nextPage: Math.min(totalPages, page + 1),
        totalItems,
        pageSize,
        pageUrlPrefix,
      },
      addedSortOrder,
    };
  }

  getAddedSortOrder = (req) => {
    const raw = (req?.query?.addedSort || req?.query?.sortOrder || "").toString().toLowerCase();
    return raw === "asc" ? "asc" : "desc";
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

  buildToolbarSortContext = (req, addedSortOrder = "desc") => {
    const normalizedOrder = addedSortOrder === "asc" ? "asc" : "desc";
    const toggleUrl = this.buildAddedSortToggleUrl(req, normalizedOrder);

    return {
      toolbarSortOrder: normalizedOrder,
      toolbarSortLabel: normalizedOrder === "asc" ? "Oldest → Newest" : "Newest → Oldest",
      toolbarSortToggleUrl: toggleUrl,
    };
  }

  buildAddedSortToggleUrl = (req, currentOrder = "desc") => {
    const nextOrder = currentOrder === "asc" ? "desc" : "asc";
    const params = new URLSearchParams();
    const query = req?.query || {};

    for (const [key, value] of Object.entries(query)) {
      if (["page", "format", "addedSort", "sortOrder"].includes(key)) {
        continue;
      }

      if (Array.isArray(value)) {
        value.forEach(entry => {
          if (entry !== undefined && entry !== null && entry !== "") {
            params.append(key, entry);
          }
        });
        continue;
      }

      if (value !== undefined && value !== null && value !== "") {
        params.append(key, value);
      }
    }

    params.set("addedSort", nextOrder);
    const queryString = params.toString();
    return queryString ? `${req.path}?${queryString}` : req.path;
  }

  buildSpotifyEmbedUrl(rawUrl) {
    if (typeof rawUrl !== "string") {
      return null;
    }

    const trimmed = rawUrl.trim();
    if (!trimmed.length) {
      return null;
    }

    const match = trimmed.match(/^https?:\/\/open\.spotify\.com\/(?:intl-[a-z]{2,}\/)?([^/?#]+)\/([A-Za-z0-9]+)(?:[/?#].*)?$/i);
    if (!match) {
      return null;
    }

    const [, type, id] = match;
    const normalizedType = (type || "").toLowerCase();
    const supportedTypes = new Set(["album", "artist", "episode", "playlist", "show", "track"]);

    if (!supportedTypes.has(normalizedType) || !id) {
      return null;
    }

    return `https://open.spotify.com/embed/${normalizedType}/${id}?utm_source=generator`;
  }

  paginateAndRender = (items, req, res, view = "gallery_view", extraContext = {}) => {
    try {
      const { pageItems, pagination, addedSortOrder } = this.buildPagination(items, req);
      const toolbarSort = this.buildToolbarSortContext(req, addedSortOrder);
      res.render(view, {
        body: pageItems,
        pagination,
        ...toolbarSort,
        ...extraContext,
      });
    } catch (e) {
      console.log(e);
      res.status(500).send("Server error");
    }
  }

  wantsJsonResponse = (req) => {
    const format = (req?.query?.format || "").toString().toLowerCase();
    return format === "json";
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

  handleTableRequest = async (req, res, dataFetcher, viewContext = {}) => {
    try {
      const filters = this.parseTagFilters(req);
      const items = await dataFetcher();
      const filteredItems = this.applyTagFiltersToItems(items, filters);
      const { pageItems, pagination, addedSortOrder } = this.buildPagination(filteredItems, req);
      const toolbarSort = this.buildToolbarSortContext(req, addedSortOrder);
      const pageItemsWithPublished = this.attachPublishedFlag(pageItems);

      if (this.wantsJsonResponse(req)) {
        return res.json({
          items: pageItemsWithPublished,
          pagination,
          filters,
          addedSortOrder,
        });
      }

      res.render("table_view", {
        body: pageItemsWithPublished,
        pagination,
        selectedTags: filters.tags,
        includeUntagged: filters.includeUntagged,
        isAdminView: this.isAdminViewRequest(req),
        ...toolbarSort,
        ...viewContext,
      });
    } catch (e) {
      console.log(e);
      res.status(500).send("Server error");
    }
  }

  all_tracks_gallery = async (req, res) => {
    console.log("ALL TRACKS");
    try {
      let tracks = await this.db.getAllTracks();
      this.paginateAndRender(tracks, req, res, "gallery_view", {
        entityLabel: "Tracks",
        isAdminView: this.isAdminViewRequest(req),
      });
    } catch (e) {
      console.log(e);
      res.status(500).send("Server error");
    }
  }

  all_albums_gallery = async (req, res) => {
    console.log("ALL ALBUMS");
    try {
      let albums = await this.db.getAllAlbums();
      this.paginateAndRender(albums, req, res, "gallery_view", {
        entityLabel: "Albums",
        isAdminView: this.isAdminViewRequest(req),
      });
    } catch (e) {
      console.log(e);
      res.status(500).send("Server error");
    }
  }

  all_tracks_table = async (req, res) => {
    console.log("ALL TRACKS (table view)");
    await this.handleTableRequest(
      req,
      res,
      () => this.db.getAllTracks(config.MONGO_DB_COLLECTION),
      {
        showAlbumColumn: true,
        entityLabel: "Tracks",
      }
    );
  }

  all_albums_table = async (req, res) => {
    console.log("ALL ALBUMS (table view)");
    await this.handleTableRequest(
      req,
      res,
      () => this.db.getAllAlbums(),
      {
        showAlbumColumn: false,
        entityLabel: "Albums",
      }
    );
  }

  form_render = async (req, res) => {
    try {
      const id = req.params.id;
      const objectId = mongoose.Types.ObjectId(id);
      const element = await this.db.findById(objectId);

      console.log("FORM RENDER ", element);

      const navPaths = this.buildViewPaths(element, req);
      const entityLabel = this.getEntityLabel(element);
      const spotifyEmbedUrl = this.buildSpotifyEmbedUrl(element?.url);
      const isAlbum = this.isAlbumType(element);

      res.render("form_view-tags", {
        track: element,
        entityLabel,
        spotifyEmbedUrl,
        isAlbum,
        isAdminView: this.isAdminViewRequest(req),
        ...navPaths,
      });
    } catch (e) {
      console.log(e);
    }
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

  post_message_render = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).send("Item not found");
      }

      const objectId = new mongoose.Types.ObjectId(id);
      const element = await this.db.findById(objectId);

      if (!element) {
        return res.status(404).send("Item not found");
      }

      const forumChannels = await this.getForumChannelsSafe();
      const navPaths = this.buildViewPaths(element, req);
      const entityLabel = this.getEntityLabel(element);
      const isPublished = Boolean(
        (element && (element.published || element.Published)) ||
        element?.discordThreadId ||
        element?.discordThreadUrl
      );

      res.render("post_message_view", {
        track: element,
        post: element,
        isPublished,
        entityLabel,
        forumChannels,
        selectedChannelId: element.discordChannelId || element.channelId || "",
        publishAction: navPaths.postMessagePath,
        isAdminView: this.isAdminViewRequest(req),
        ...navPaths,
      });
    } catch (err) {
      console.error("Error rendering post message view:", err);
      res.status(500).send("Server error");
    }
  }

  publishDiscordPost = async (req, res) => {
    if (!this.discordBot) {
      return res.status(503).send("Discord integration is not configured.");
    }

    const toStringSafe = (value) => {
      if (typeof value === "string") {
        return value;
      }
      if (value === undefined || value === null) {
        return "";
      }
      return String(value);
    };

    const sendThreadMessageInChunks = async (threadId, content) => {
      const message = toStringSafe(content);
      if (!threadId || !message.trim()) {
        return;
      }

      const MAX_LENGTH = 2000;
      for (let offset = 0; offset < message.length; offset += MAX_LENGTH) {
        const segment = message.slice(offset, offset + MAX_LENGTH);
        await this.discordBot.sendThreadMessage(threadId, segment);
      }
    };

    const sendThreadMessageIfPresent = async (threadId, label, value, options = {}) => {
      const normalized = toStringSafe(value).trim();
      if (!threadId || !normalized) {
        return false;
      }

      const { sameLine = false } = options;
      const joiner = sameLine ? " " : "\n";
      const prefix = label ? `${label}${joiner}` : "";
      await sendThreadMessageInChunks(threadId, `${prefix}${normalized}`);
      return true;
    };

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).send("Item not found");
    }

    const objectId = new mongoose.Types.ObjectId(id);
    const item = await this.db.findById(objectId);
    if (!item) {
      return res.status(404).send("Item not found");
    }

    const channelId = (req.body.channelId || "").trim();
    const title = (req.body.title || "").trim();
    const sourceUrl = (req.body.url || "").trim();
    const thumbnailUrl = (req.body.thumbnail || "").trim();
    const hasLyricsInput = Object.prototype.hasOwnProperty.call(req.body, "lyrics");
    const hasLyricsSourceInput = Object.prototype.hasOwnProperty.call(req.body, "lyrics_source");
    const lyricsRaw = hasLyricsInput ? req.body.lyrics : item.lyrics;
    const lyricsSourceRaw = hasLyricsSourceInput ? req.body.lyrics_source : item.lyrics_source;
    const lyrics = toStringSafe(lyricsRaw).trim();
    const lyricsSource = toStringSafe(lyricsSourceRaw).trim();

    if (!channelId) {
      return res.status(400).send("Select a Discord forum channel before publishing.");
    }
    if (!title) {
      return res.status(400).send("Title is required.");
    }
    if (!thumbnailUrl) {
      return res.status(400).send("Provide a thumbnail to publish this item to Discord.");
    }

    const parsePostTags = (rawValue) => {
      if (!rawValue) return [];
      try {
        const parsed = Array.isArray(rawValue) ? rawValue : JSON.parse(rawValue);
        if (!Array.isArray(parsed)) {
          return [];
        }
        return parsed
          .map(entry => {
            if (!entry) return null;
            if (typeof entry === "string") {
              const clean = entry.trim();
              return clean ? { label: clean, id: null } : null;
            }
            const label = (entry.label || entry.name || entry.value || "").trim();
            const id = entry.id ? String(entry.id) : null;
            if (!label && !id) {
              return null;
            }
            return { label, id };
          })
          .filter(Boolean);
      } catch (err) {
        console.warn("Failed to parse postTags payload:", err.message);
        return [];
      }
    };

    const postTags = parsePostTags(req.body.postTags);
    const discordTags = postTags.map(tag => tag.id || tag.label).filter(Boolean);
    const initialContent = thumbnailUrl;
    const normalizedItemType = toStringSafe(item.type).toLowerCase();
    const isAlbumItem = normalizedItemType.includes("album");
    const isTrackItem = normalizedItemType.includes("track");
    const albumItemUrl = toStringSafe(item.url).trim();
    const trackAlbumUrl = toStringSafe(item.album_url).trim();
    let publishedThreadUrl = "";
    let publishedThreadId = "";

    console.log(`Publishing Discord forum post with title "${title}" to channel ${channelId} with tags:`, discordTags);

    try {
      const { thread } = await this.discordBot.createForumPost({
        channelId,
        title,
        content: initialContent,
        tags: discordTags,
        createMissingTags: true,
      });

      if (thread && thread.id && sourceUrl) {
        try {
          await sendThreadMessageInChunks(thread.id, sourceUrl);
        } catch (followUpErr) {
          console.error(`Failed to send URL message to thread ${thread.id}:`, followUpErr);
          return res.status(500).send("Published thread but failed to send the URL message.");
        }
      }

      try {
        await sendThreadMessageIfPresent(thread?.id, "**Lyrics:**", lyrics);
      } catch (lyricsErr) {
        console.error(`Failed to send lyrics message to thread ${thread?.id || "unknown"}:`, lyricsErr);
        return res.status(500).send("Published thread but failed to send the lyrics message.");
      }

      try {
        await sendThreadMessageIfPresent(thread?.id, "**Lyrics Source:**", lyricsSource);
      } catch (lyricsSourceErr) {
        console.error(`Failed to send lyrics source message to thread ${thread?.id || "unknown"}:`, lyricsSourceErr);
        return res.status(500).send("Published thread but failed to send the lyrics source message.");
      }

      if (thread && thread.id) {
        publishedThreadId = thread.id;
        publishedThreadUrl = `https://discord.com/channels/${this.discordBot.guildId}/${thread.id}`;
      }

      if (isAlbumItem && thread?.id && albumItemUrl) {
        let relatedTrackThreads = [];

        try {
          relatedTrackThreads = await Track.find({
            album_url: albumItemUrl,
            discordThreadUrl: { $nin: [null, undefined, ""] },
          })
            .select({ discordThreadUrl: 1, discordThreadId: 1 })
            .sort({ name: 1 })
            .lean();
        } catch (relatedThreadsFetchErr) {
          console.error(`Failed to load related track threads for album ${id}:`, relatedThreadsFetchErr);
          return res.status(500).send("Published thread but failed to load related track threads.");
        }

        if (relatedTrackThreads.length) {
          for (const trackDoc of relatedTrackThreads) {
            const relatedThreadUrl = toStringSafe(trackDoc.discordThreadUrl).trim();
            if (!relatedThreadUrl) {
              continue;
            }
            try {
              await sendThreadMessageInChunks(publishedThreadId, relatedThreadUrl);
            } catch (relatedThreadsErr) {
              console.error(`Failed to share track thread URL ${trackDoc.discordThreadId || "unknown"} in album ${id}:`, relatedThreadsErr);
            }
          }

          if (publishedThreadUrl) {
            for (const trackDoc of relatedTrackThreads) {
              const trackThreadId = toStringSafe(trackDoc.discordThreadId).trim();
              if (!trackThreadId) {
                continue;
              }
              try {
                await sendThreadMessageInChunks(trackThreadId, publishedThreadUrl);
              } catch (albumLinkErr) {
                console.error(`Failed to send album thread URL to track thread ${trackDoc.discordThreadId || "unknown"} for album ${id}:`, albumLinkErr);
              }
            }
          }
        }
      }

      if (isTrackItem && publishedThreadId && trackAlbumUrl) {
        let albumDoc = null;

        try {
          albumDoc = await Album.findOne({
            url: trackAlbumUrl,
            discordThreadUrl: { $nin: [null, undefined, ""] },
          })
            .select({ discordThreadUrl: 1, discordThreadId: 1 })
            .lean();
        } catch (albumLookupErr) {
          console.error(`Failed to find related album for track ${id}:`, albumLookupErr);
          return res.status(500).send("Published thread but failed to find related album information.");
        }

        if (albumDoc) {
          const albumThreadUrlExisting = toStringSafe(albumDoc.discordThreadUrl).trim();
          if (albumThreadUrlExisting) {
            try {
              await sendThreadMessageInChunks(publishedThreadId, albumThreadUrlExisting);
            } catch (albumUrlSendErr) {
              console.error(`Failed to send related album thread URL to track ${id}:`, albumUrlSendErr);
            }
          }

          const albumThreadIdExisting = toStringSafe(albumDoc.discordThreadId).trim();
          if (albumThreadIdExisting && publishedThreadUrl) {
            try {
              await sendThreadMessageInChunks(albumThreadIdExisting, publishedThreadUrl);
            } catch (trackUrlSendErr) {
              console.error(`Failed to send track thread URL to related album for track ${id}:`, trackUrlSendErr);
            }
          }
        }
      }

      const updatePayload = {
        discordChannelId: channelId,
        discordThreadId: "",
        discordThreadUrl: "",
        published: true,
      };

      if (thread && thread.id) {
        updatePayload.discordThreadId = thread.id;
        updatePayload.discordThreadUrl = publishedThreadUrl;
      }

      try {
        await this.db.updateById(item._id, updatePayload);
      } catch (updateErr) {
        console.warn(`Failed to persist Discord metadata for ${id}:`, updateErr.message);
      }

      const navPaths = this.buildViewPaths(item, { adminView: true });
      const redirectPath = (navPaths && navPaths.listViewPath) ? navPaths.listViewPath : "/list/tracks";
      console.log(`Published Discord thread ${thread?.id || ""} for item ${id} — redirecting to ${redirectPath}`);
      res.redirect(redirectPath);
    } catch (err) {
      console.error("Failed to publish Discord forum post:", err);
      res.status(500).send("Failed to publish Discord forum post.");
    }
  }

  async tracks_render(req, res) {
    try {
      const tracks = await Track.find()
        .sort({ name: 1 })
        .lean();
      console.log("TRACKS ", tracks);

  res.render("gallery_view", {
        title: "Audio",
        isAdd: true,
        tracks,
      });
    } catch (e) {
      console.log(e);
    }
  }

  async artists_render(req, res) {
    try {
      let artists = await Track.distinct("artist");
      artists = artists.filter((artist) => artist !== "");
      artists.sort();

      console.log("ARTISTS ", artists);

      res.render("artists_view", {
        title: "Audio",
        isAdd: true,
        artists,
      });
    } catch (e) {
      console.log(e);
    }
  }

  async albums_render(req, res) {
    try {
      const albums = await Album.find()
        .sort({ name: 1 })
        .lean();
      console.log("ALBUMS", albums);

      res.render("albums_view", {
        title: "Audio",
        isAdd: true,
        tracks,
      });
    } catch (e) {
      console.log(e);
    }
  }

  update = async (req, res) => {
    try {
      const { id } = req.params;
      const data = { ...req.body };
      const objectId = mongoose.Types.ObjectId(id);

      console.log("Received data for update:", data);

      // Convert tags from CSV string to array
      if (typeof data.tags === "string") {
        data.tags = data.tags
          .split(",")
          .map(tag => tag.trim())
          .filter(Boolean);
      }

      const updatedDoc = await this.db.updateById(objectId, data);
      if (!updatedDoc) {
        throw new Error("No matching document found");
      }

      console.log("Updated document:", updatedDoc);
      const wantsJson = req.xhr ||
        req.headers["x-requested-with"] === "XMLHttpRequest" ||
        ((req.headers.accept || "").includes("application/json"));

      if (wantsJson) {
        return res.json({ success: true, message: "Changes were done" });
      }

      const navPaths = this.buildViewPaths(updatedDoc.updatedDoc, {
        adminView: this.isAdminMutationRequest(req),
      });
      res.redirect(navPaths.galleryViewPath || "/tracks");
    } catch (e) {
      console.error("Error updating document:", e);
      const wantsJson = req.xhr ||
        req.headers["x-requested-with"] === "XMLHttpRequest" ||
        ((req.headers.accept || "").includes("application/json"));

      if (wantsJson) {
        return res.status(500).json({ success: false, message: "Error updating document" });
      }

      res.status(500).send("Error updating document");
    }
  };


  async deleteTrack(req, res) {
    const { id } = req.params;
    const logPrefix = "[DeleteFlow]";
    console.log(logPrefix, "Received delete request", {
      id,
      path: req.originalUrl,
    });

    try {
      const deleteTargets = [
        { name: "track", model: Track },
        { name: "album", model: Album },
      ];

      let deletedDoc = null;
      let deletedType = null;

      for (const { name, model } of deleteTargets) {
        try {
          const result = await model.findByIdAndDelete(id);
          if (result) {
            deletedDoc = result;
            deletedType = name;
            break;
          }
        } catch (err) {
          // capture invalid ObjectId or model-specific issues but continue to other models
          console.warn(logPrefix, `Failed delete attempt on ${name} model`, {
            id,
            error: err?.message || err,
          });
        }
      }

      if (!deletedDoc) {
        console.warn(logPrefix, "No matching document found to delete", { id });
      } else {
        console.log(logPrefix, "Successfully deleted document", { id, type: deletedType });
      }
      const redirectPath = this.isAdminMutationRequest(req) ? "/admin/tracks" : "/";
      res.redirect(redirectPath);
    } catch (err) {
      console.error(logPrefix, "Error deleting document", {
        id,
        error: err?.message || err,
      });
      res.status(500).send("Error deleting document");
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

  createNewTrack = async (req, res) => {
    console.log("CREATE NEW TRACK");
    res.send(null);
    return;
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

  async scrapeData(url) {
    const data = youtubeScraper.scrapeData(url);
    return data;
  }

  async serveCSS(req, res) {
    const filename = req.params.filename;

    // Server-rendered Handlebars pages still load legacy CSS through this
    // route, so the file lookup must stay anchored to this repository's
    // `public/` directory rather than the caller's working directory.
    const filePath = path.join(__dirname, "../public", filename);
    fs.readFile(filePath, (err, data) => {
      if (err) {
        console.error(err);
        res.status(404).send("Stylesheet not found");
        return;
      }
      res.setHeader("Content-Type", "text/css");
      res.send(data.toString("utf-8"));
    });
  }

  async serveScripts(req, res) {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, "../scripts", filename);
    fs.readFile(filePath, (err, data) => {
      if (err) {
        console.error(err);
        res.status(404).send('Script not found');
        return;
      }
      res.setHeader("Content-Type", "text/javascript");
      res.send(data.toString("utf-8"));
    });
  }
}

module.exports = new formController();
