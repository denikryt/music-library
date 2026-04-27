require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Events, ChannelType } = require('discord.js');

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID;
const SERVER_BASE_URL = (process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, '');

async function notifyServerThreadDeletion(threadId) {
  if (!threadId) {
    return;
  }

  const endpoint = `${SERVER_BASE_URL}/discord/thread/deleted`;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ threadId }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`Failed to notify server about thread ${threadId} deletion:`, response.status, errorBody);
      return;
    }

    const payload = await response.json().catch(() => null);
    console.log(`Server acknowledged deletion of thread ${threadId}:`, payload);
  } catch (err) {
    console.error(`Error notifying server about thread ${threadId} deletion:`, err);
  }
}

async function notifyServerChannelDeletion(channelId) {
  if (!channelId) {
    return;
  }

  const endpoint = `${SERVER_BASE_URL}/discord/channel/deleted`;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ channelId }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`Failed to notify server about channel ${channelId} deletion:`, response.status, errorBody);
      return;
    }

    const payload = await response.json().catch(() => null);
    console.log(`Server acknowledged deletion of channel ${channelId}:`, payload);
  } catch (err) {
    console.error(`Error notifying server about channel ${channelId} deletion:`, err);
  }
}

let discordClientInstance = null;

function startDiscordListener(options = {}) {
  if (discordClientInstance) {
    return discordClientInstance;
  }

  const {
    token = BOT_TOKEN,
    guildId = GUILD_ID,
  } = options;

  if (!token) {
    console.warn('Discord bot listener not started: DISCORD_BOT_TOKEN is missing.');
    return null;
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildMessageReactions,
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
  });

  client.once(Events.ClientReady, readyClient => {
    console.log(`✅ Discord bot listener logged in as ${readyClient.user.tag}`);
    if (guildId) {
      const guild = readyClient.guilds.cache.get(guildId);
      console.log(guild ? `Connected to guild ${guild.name}` : 'Guild not found in cache yet.');
    }
  });

  client.on(Events.GuildCreate, guild => {
    console.log(`➕ Joined guild: ${guild.name} (${guild.id})`);
  });

  client.on(Events.GuildDelete, guild => {
    console.log(`➖ Removed from guild: ${guild.name ?? 'unknown'} (${guild.id})`);
  });

  client.on(Events.ChannelCreate, channel => {
    console.log(`🆕 Channel created: ${channel.name} (${channel.id}) in guild ${channel.guild?.name}`);
  });

  client.on(Events.ChannelDelete, async channel => {
    const channelName = channel?.name ?? 'unknown';
    const guildName = channel?.guild?.name ?? 'unknown guild';
    const isThreadChannel = [
      ChannelType.PublicThread,
      ChannelType.PrivateThread,
      ChannelType.AnnouncementThread,
    ].includes(channel?.type);

    if (isThreadChannel) {
      return;
    }

    console.log(`🗑️ Channel deleted: ${channelName} (${channel.id}) in ${guildName}`);
    await notifyServerChannelDeletion(channel.id);
  });

  client.on(Events.ThreadDelete, async thread => {
    const parent = thread.parent;
    const parentName = parent?.name ?? 'unknown parent';
    const guildName = thread.guild?.name ?? 'unknown guild';
    const isForumThread =
      parent?.type === ChannelType.GuildForum ||
      thread.type === ChannelType.PublicThread ||
      thread.type === ChannelType.PrivateThread;

    if (isForumThread) {
      console.log(
        `🗑️ Forum thread deleted: ${thread.name ?? 'untitled'} (${thread.id}) in ${parentName} / ${guildName}`,
      );
      await notifyServerThreadDeletion(thread.id);
      return;
    }

    await notifyServerThreadDeletion(thread.id);
    console.log(`🗑️ Thread deleted: ${thread.name ?? 'untitled'} (${thread.id}) in ${guildName}`);
  });

  client.on(Events.MessageCreate, async message => {
    if (message.author.bot) return;

    if (message.content === '!ping') {
      await message.reply('🏓 Pong!');
    }

    if (message.content.startsWith('!echo ')) {
      await message.channel.send(message.content.slice(6));
    }
  });

  client.on(Events.MessageDelete, async message => {
    try {
      if (message.partial) {
        const fetched = await message.fetch();
        message = fetched;
      }
    } catch (err) {
      console.warn(`Could not fetch deleted message ${message.id}:`, err.message);
    }

    const author = message.author ? `${message.author.tag} (${message.author.id})` : 'unknown author';
    const channelName = message.channel?.name ?? `channel ${message.channelId}`;
    const content = message.content?.trim() || '[no cached content]';

    console.log(`🗑️ Message deleted by ${author} in ${channelName}: ${content}`);
  });

  client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'ping') {
      await interaction.reply({ content: 'Slash pong!', ephemeral: true });
    }
  });

  client.on(Events.Error, err => {
    console.error('Discord client error:', err);
  });

  client.login(token).catch(err => {
    console.error('Failed to start Discord bot listener:', err);
    client.destroy();
    discordClientInstance = null;
  });

  discordClientInstance = client;
  return client;
}

if (require.main === module) {
  startDiscordListener();
}

module.exports = {
  startDiscordListener,
};
