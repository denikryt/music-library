require('dotenv').config();

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID;

class DiscordBot {
  constructor({ token, guildId }) {
    if (!token) {
      throw new Error('DiscordBot requires a bot token.');
    }
    if (!guildId) {
      throw new Error('DiscordBot requires a guild ID.');
    }

    this.token = token;
    this.guildId = guildId;
    this.apiBase = 'https://discord.com/api/v10';
  }

  async getForumChannels() {
    const response = await this._discordFetch(`/guilds/${this.guildId}/channels`);
    const channels = await response.json();
    if (!Array.isArray(channels)) {
      throw new Error('Unexpected response when fetching guild channels.');
    }

    return channels
      .filter(channel => channel.type === 15)
      .map(channel => ({ name: channel.name, id: channel.id }));
  }

  async getAvailableChannelTags(channelId) {
    const channel = await this._fetchChannel(channelId);
    const availableTags = Array.isArray(channel.available_tags) ? channel.available_tags : [];
    return availableTags.map(tag => ({
      name: tag.name,
      id: tag.id,
    }));
  }

  async getThreadTags(threadId, options = {}) {
    if (!threadId) {
      throw new Error('getThreadTags requires a threadId.');
    }

    const { channelId: preferredChannelId = "" } = options;

    const thread = await this._fetchChannel(threadId);
    const appliedTagIds = Array.isArray(thread.applied_tags) ? thread.applied_tags : [];
    const parentChannelId = preferredChannelId || thread.parent_id || "";

    if (!appliedTagIds.length) {
      return [];
    }

    if (!parentChannelId) {
      return appliedTagIds.map(tagId => ({
        id: tagId,
        name: String(tagId),
      }));
    }

    const parentChannel = await this._fetchChannel(parentChannelId);
    const availableTags = Array.isArray(parentChannel.available_tags) ? parentChannel.available_tags : [];
    const tagLookup = new Map(
      availableTags.map(tag => [String(tag.id), tag.name])
    );

    return appliedTagIds.map(tagId => ({
      id: tagId,
      name: tagLookup.get(String(tagId)) || String(tagId),
    }));
  }

  async createForumPost({ channelId, title, content, tags = [], createMissingTags = false }) {
    if (!channelId) {
      throw new Error('createForumPost requires a channelId.');
    }
    if (!title) {
      throw new Error('createForumPost requires a title.');
    }
    if (!content) {
      throw new Error('createForumPost requires content.');
    }

    const { tagIds, createdTags } = await this._resolveTagIds(channelId, tags, {
      createMissingTags,
    });

    const payload = {
      name: title,
      message: {
        content,
      },
    };

    if (tagIds.length > 0) {
      payload.applied_tags = tagIds;
    }

    const response = await this._discordFetch(`/channels/${channelId}/threads`, {
      method: 'POST',
      body: payload,
    });
    const thread = await response.json();

    return {
      thread,
      appliedTagIds: tagIds,
      createdTags,
    };
  }

  async sendThreadMessage(threadId, content) {
    if (!threadId) {
      throw new Error('sendThreadMessage requires a threadId.');
    }
    if (!content) {
      throw new Error('sendThreadMessage requires content.');
    }

    const response = await this._discordFetch(`/channels/${threadId}/messages`, {
      method: 'POST',
      body: { content },
    });

    return response.json();
  }

  async _resolveTagIds(channelId, tags, options = {}) {
    if (!tags || tags.length === 0) {
      return {
        tagIds: [],
        createdTags: [],
      };
    }

    const { createMissingTags = false } = options;
    const createdTags = [];
    const numericPattern = /^\d+$/;
    const normalizedTags = tags.map(tag => {
      if (typeof tag === 'string') {
        return tag;
      }
      if (typeof tag === 'number' || typeof tag === 'bigint') {
        return String(tag);
      }
      throw new Error('Tags must be strings, numbers, or Discord snowflake IDs.');
    });
    const unresolved = normalizedTags.filter(tag => !numericPattern.test(tag));

    if (unresolved.length === 0) {
      return {
        tagIds: normalizedTags,
        createdTags,
      };
    }

    const channel = await this._fetchChannel(channelId);
    let availableTags = Array.isArray(channel.available_tags) ? channel.available_tags : [];
    let tagLookup = new Map(
      availableTags.map(tag => [tag.name.toLowerCase(), tag.id])
    );

    const missingNames = unresolved.filter(tag => !tagLookup.has(tag.toLowerCase()));
    if (missingNames.length > 0) {
      if (!createMissingTags) {
        const knownTags = availableTags.map(t => `"${t.name}"`).join(', ') || 'none';
        throw new Error(`Tag(s) ${missingNames.map(n => `"${n}"`).join(', ')} not found in channel ${channelId}. Available tags: ${knownTags}`);
      }

      const updatedChannel = await this._addChannelTags(channelId, availableTags, missingNames);
      availableTags = Array.isArray(updatedChannel.available_tags) ? updatedChannel.available_tags : availableTags;
      tagLookup = new Map(
        availableTags.map(tag => [tag.name.toLowerCase(), tag.id])
      );
      createdTags.push(...missingNames);
    }

    const tagIds = normalizedTags.map(tag => {
      if (numericPattern.test(tag)) {
        return tag;
      }
      const matchedId = tagLookup.get(tag.toLowerCase());
      if (!matchedId) {
        const knownTags = availableTags.map(t => `"${t.name}"`).join(', ') || 'none';
        throw new Error(`Tag "${tag}" not found in channel ${channelId}. Available tags: ${knownTags}`);
      }
      return matchedId;
    });

    return {
      tagIds,
      createdTags,
    };
  }

  async _fetchChannel(channelId) {
    const response = await this._discordFetch(`/channels/${channelId}`);
    return response.json();
  }

  async _addChannelTags(channelId, existingTags, namesToCreate) {
    if (namesToCreate.length === 0) {
      return { available_tags: existingTags };
    }

    const serializeTag = (tag) => {
      const serialized = {
        name: tag.name,
        moderated: Boolean(tag.moderated),
      };

      if (tag.id) {
        serialized.id = tag.id;
      }
      if (tag.emoji_id) {
        serialized.emoji_id = tag.emoji_id;
      }
      if (tag.emoji_name) {
        serialized.emoji_name = tag.emoji_name;
      }

      return serialized;
    };

    const payload = {
      available_tags: [
        ...existingTags.map(serializeTag),
        ...namesToCreate.map(name => ({
          name,
          moderated: false,
        })),
      ],
    };

    const response = await this._discordFetch(`/channels/${channelId}`, {
      method: 'PATCH',
      body: payload,
    });

    return response.json();
  }

  async _discordFetch(path, options = {}) {
    const url = `${this.apiBase}${path}`;
    const {
      method = 'GET',
      body,
      headers = {},
    } = options;

    const requestInit = {
      method,
      headers: {
        Authorization: `Bot ${this.token}`,
        ...headers,
      },
    };

    if (body !== undefined) {
      requestInit.body = typeof body === 'string' ? body : JSON.stringify(body);
      requestInit.headers['Content-Type'] = requestInit.headers['Content-Type'] || 'application/json';
    }

    const response = await fetch(url, requestInit);

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Discord API error ${response.status} ${response.statusText} for ${method.toUpperCase()} ${path}\n${errorBody}`);
    }

    return response;
  }
}

module.exports = DiscordBot;
