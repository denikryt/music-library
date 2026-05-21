/**
 * Discord-facing catalog service.
 *
 * The service isolates Discord-specific publish and sync logic from the main
 * catalog controllers so the server transport layer does not also own bot
 * orchestration and cross-collection cleanup rules.
 */

const DiscordBot = require("../../scripts/discord-bot-scripts.js");

/**
 * Create one Discord catalog service over explicit repositories.
 */
function createDiscordCatalogService({
  tracksRepository,
  albumsRepository,
}) {
  const discordToken = process.env.DISCORD_BOT_TOKEN;
  const discordGuildId = process.env.DISCORD_GUILD_ID;
  let discordBot = null;

  if (discordToken && discordGuildId) {
    try {
      discordBot = new DiscordBot({ token: discordToken, guildId: discordGuildId });
    } catch (error) {
      console.warn("Failed to initialize DiscordBot:", error.message);
    }
  } else {
    console.warn("Discord integration disabled: missing DISCORD_BOT_TOKEN or DISCORD_GUILD_ID.");
  }

  /**
   * Return the current bot instance when configured.
   */
  function getBot() {
    return discordBot;
  }

  /**
   * Return forum channels or an empty list when Discord is unavailable.
   */
  async function getForumChannelsSafe() {
    if (!discordBot) {
      return [];
    }

    try {
      return await discordBot.getForumChannels();
    } catch (error) {
      console.error("Failed to fetch Discord forum channels:", error.message);
      return [];
    }
  }

  /**
   * Return channel tags or a stable empty payload when Discord is unavailable.
   */
  async function getAvailableChannelTags(channelId) {
    if (!discordBot) {
      return [];
    }

    return discordBot.getAvailableChannelTags(channelId);
  }

  /**
   * Return thread tags or a stable empty payload when Discord is unavailable.
   */
  async function getThreadTags(threadId, options = {}) {
    if (!discordBot) {
      return [];
    }

    return discordBot.getThreadTags(threadId, options);
  }

  /**
   * Publish one explicit track or album document to Discord.
   */
  async function publishItem({
    item,
    channelId,
    tags = [],
  }) {
    if (!discordBot) {
      const error = new Error("Discord integration is not configured");
      error.statusCode = 503;
      throw error;
    }

    const thumbnailUrl = (item.thumbnail || "").trim();
    const title = (item.name || "").trim();
    if (!thumbnailUrl) {
      const error = new Error("Item has no thumbnail");
      error.statusCode = 400;
      throw error;
    }
    if (!title) {
      const error = new Error("Item has no title");
      error.statusCode = 400;
      throw error;
    }

    const { thread } = await discordBot.createForumPost({
      channelId,
      title,
      content: thumbnailUrl,
      tags,
      createMissingTags: true,
    });

    if (thread?.id && item.url) {
      await discordBot.sendThreadMessage(thread.id, item.url);
    }

    const threadUrl = thread?.id
      ? `https://discord.com/channels/${discordBot.guildId}/${thread.id}`
      : "";

    const updatePayload = {
      discordChannelId: channelId,
      discordThreadId: thread?.id || "",
      discordThreadUrl: threadUrl,
      published: true,
    };

    if (item.type?.toLowerCase().includes("album")) {
      await albumsRepository.updateAlbumById(item._id, updatePayload);
    } else {
      await tracksRepository.updateTrackById(item._id, updatePayload);
    }

    return {
      success: true,
      threadId: thread?.id,
      threadUrl,
    };
  }

  /**
   * Clear Discord metadata for documents bound to a deleted channel.
   */
  async function handleChannelDeletion(channelId) {
    const resetPayload = {
      discordChannelId: "",
      discordThreadId: "",
      discordThreadUrl: "",
      published: false,
    };

    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const operations = [
      { type: "track", repository: tracksRepository },
      { type: "album", repository: albumsRepository },
    ];

    const updateQueue = [];
    let totalModified = 0;
    let totalMatched = 0;

    for (const { repository, type } of operations) {
      const docs = await repository.findIdsByDiscordChannel(channelId);
      if (!docs.length) {
        continue;
      }

      totalMatched += docs.length;
      updateQueue.push(...docs.map((doc) => ({ repository, type, id: doc._id })));
    }

    for (let index = 0; index < updateQueue.length; index += 1) {
      const { repository, type, id } = updateQueue[index];
      try {
        await repository.clearDiscordMetadataById(id, resetPayload);
        totalModified += 1;
        console.log(`Cleared Discord metadata for ${type} ${id} with deleted channel ${channelId}`);
      } catch (error) {
        console.error(`Failed to clear Discord metadata for ${type} ${id} with channel ${channelId}:`, error);
      }

      if (index < updateQueue.length - 1) {
        await delay(1000);
      }
    }

    return {
      totalMatched,
      totalModified,
    };
  }

  /**
   * Clear Discord metadata for documents bound to a deleted thread.
   */
  async function handleThreadDeletion(threadId) {
    const resetPayload = {
      discordChannelId: "",
      discordThreadId: "",
      discordThreadUrl: "",
      published: false,
    };

    const operations = [
      { type: "track", repository: tracksRepository },
      { type: "album", repository: albumsRepository },
    ];

    let totalModified = 0;
    for (const { repository, type } of operations) {
      const result = await repository.clearDiscordMetadataByThreadId(threadId, resetPayload);
      if (result?.modifiedCount) {
        totalModified += result.modifiedCount;
        console.log(`Cleared Discord metadata for ${result.modifiedCount} ${type}(s) with thread ${threadId}`);
      }
    }

    return {
      totalModified,
    };
  }

  return {
    getAvailableChannelTags,
    getBot,
    getForumChannelsSafe,
    getThreadTags,
    handleChannelDeletion,
    handleThreadDeletion,
    publishItem,
  };
}

module.exports = {
  createDiscordCatalogService,
};
