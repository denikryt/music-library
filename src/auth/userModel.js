/**
 * Mongoose user model for the admin-only auth layer.
 *
 * Keeping the auth model outside the music-domain registry narrows the
 * responsibility of `src/models.js` and makes it clearer which persistence
 * state belongs to authentication versus catalog runtime.
 */

const { model, mongoose } = require("mongoose");
const config = require("../../config.js");

/**
 * User documents back the admin-only session flow.
 */
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, required: true, default: "admin" },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  lastLoginAt: { type: Date, default: null },
}, { collection: config.MONGODB_COLLECTION_USERS });

const User = mongoose.models.User || model("User", userSchema);

module.exports = {
  User,
};
