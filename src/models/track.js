const { Schema, model, mongoose } = require("mongoose");

const trackSchema = new mongoose.Schema({
  url: { type: String, required: true },
  thumbnail: { type: String, required: true },
  type: { type: String, required: true},
  tag: { type: String },
  name: { type: String, default: "Unknown"  },
  album: { type: String },
  artist: { type: String },
},
  { collection: 'tracks' });

module.exports = model("trackSchema", trackSchema);
