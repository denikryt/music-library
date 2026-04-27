const { Schema, model, mongoose } = require("mongoose");
const config = require("../config.js");
const { url } = require("./bot/bot.js");

const trackCollection = config.MONGODB_COLLECTION_TRACKS_SPOTIFY;
const albumCollection = config.MONGODB_COLLECTION_ALBUMS;

const trackSchema = new mongoose.Schema({
  url: { type: String, required: true },
  thumbnail: { type: String, required: true },
  type: { type: String, required: true},
  name: { type: String, default: "Unknown"  },
  artist: { type: String, default: "Unknown"  },
  album_name: { type: String, default: "Unknown"  },
  album_url: { type: String, default: "Unknown"  },
  tags: { type: Array, default: [] },
  added_at: { type: Date, default: null },
  lyrics: { type: String, default: ""  },
  lyrics_source: { type: String, default: ""  },
  notes: { type: String, default: ""  },
  published: { type: Boolean, default: false },
  discordChannelId: { type: String, default: "" },
  discordThreadId: { type: String, default: "" },
  discordThreadUrl: { type: String, default: "" },
},
  { collection: trackCollection });

const albumSchema = new mongoose.Schema({
  url: { type: String, required: true },
  thumbnail: { type: String, required: true },
  type: { type: String, required: true},
  name: { type: String, default: "Unknown"  },
  artist: { type: String, default: "Unknown"  },
  tags: { type: Array, default: [] },
  added_at: { type: Date, default: null },
  notes: { type: String, default: ""  },
  published: { type: Boolean, default: false },
  discordChannelId: { type: String, default: "" },
  discordThreadId: { type: String, default: "" },
  discordThreadUrl: { type: String, default: "" },
},
  { collection: albumCollection });

module.exports = {
  Track: model("Track", trackSchema),
  Album: model("Album", albumSchema)
};
