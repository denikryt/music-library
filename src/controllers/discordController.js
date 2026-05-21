/**
 * Discord HTTP controller.
 *
 * This controller keeps request validation and HTTP response mapping around the
 * Discord domain service. It does not reach into Mongoose models directly.
 */

const mongoose = require("mongoose");
const { tracksRepository, albumsRepository } = require("./catalogController.js");
const { createDiscordCatalogService } = require("../services/discordCatalogService.js");

const discordCatalogService = createDiscordCatalogService({
  tracksRepository,
  albumsRepository,
});

/**
 * Resolve one explicit catalog item by collection and id for publish flows.
 */
async function findExplicitCollectionItem(collection, id) {
  if (collection === "album") {
    return albumsRepository.findByIdLean(id);
  }
  if (collection === "track") {
    return tracksRepository.findByIdLean(id);
  }
  return null;
}

const discordController = {
  /**
   * Return forum channels for the publish UI.
   */
  async getDiscordChannels(_req, res) {
    try {
      return res.json(await discordCatalogService.getForumChannelsSafe());
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Server error" });
    }
  },

  /**
   * Return available tags for one forum channel.
   */
  async getForumChannelTags(req, res) {
    const { channelId } = req.params;
    if (!channelId) {
      return res.status(400).json({ tags: [] });
    }

    try {
      const tags = await discordCatalogService.getAvailableChannelTags(channelId);
      return res.json({ tags });
    } catch (error) {
      console.error(`Failed to fetch Discord tags for channel ${channelId}:`, error.message);
      return res.status(500).json({ tags: [] });
    }
  },

  /**
   * Return tags assigned to one existing thread.
   */
  async getThreadTags(req, res) {
    const { threadId } = req.params;
    const channelId = (req.query?.channelId || "").trim();

    if (!threadId) {
      return res.status(400).json({ tags: [] });
    }

    try {
      const tags = await discordCatalogService.getThreadTags(threadId, { channelId });
      return res.json({ tags });
    } catch (error) {
      console.error(`Failed to fetch Discord tags for thread ${threadId}:`, error.message);
      return res.status(500).json({ tags: [] });
    }
  },

  /**
   * Publish one explicit track or album to Discord.
   */
  async publishDiscord(req, res) {
    const { collection, id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: "Not found" });
    }

    const item = await findExplicitCollectionItem(collection, id);
    if (!item) {
      return res.status(404).json({ error: "Not found" });
    }

    const { channel, tags = [] } = req.body;
    if (!channel) {
      return res.status(400).json({ error: "channel is required" });
    }

    try {
      const result = await discordCatalogService.publishItem({
        item,
        channelId: channel,
        tags,
      });
      return res.json(result);
    } catch (error) {
      console.error(error);
      return res.status(error.statusCode || 500).json({
        error: error.message || "Failed to publish to Discord",
      });
    }
  },

  /**
   * Clear Discord metadata for items linked to one deleted thread.
   */
  async handleDiscordThreadDeletion(req, res) {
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

    try {
      const result = await discordCatalogService.handleThreadDeletion(threadId);
      if (!result.totalModified) {
        return res.status(404).json({
          success: false,
          message: `No items found with discordThreadId ${threadId}`,
        });
      }

      return res.json({
        success: true,
        clearedCount: result.totalModified,
      });
    } catch (error) {
      console.error(`Failed to clear Discord metadata for thread ${threadId}:`, error);
      return res.status(500).json({
        success: false,
        message: "Internal server error while clearing Discord metadata.",
      });
    }
  },

  /**
   * Clear Discord metadata for items linked to one deleted forum channel.
   */
  async handleDiscordChannelDeletion(req, res) {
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

    try {
      const result = await discordCatalogService.handleChannelDeletion(channelId);
      if (!result.totalModified) {
        return res.status(404).json({
          success: false,
          message: `No items found with discordChannelId ${channelId}`,
        });
      }

      return res.json({
        success: true,
        clearedCount: result.totalModified,
        matchedCount: result.totalMatched,
      });
    } catch (error) {
      console.error(`Failed to clear Discord metadata for channel ${channelId}:`, error);
      return res.status(500).json({
        success: false,
        message: "Internal server error while clearing Discord metadata for channel.",
      });
    }
  },
};

module.exports = {
  discordController,
};
