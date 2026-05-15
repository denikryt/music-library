/**
 * Auth service for the admin-only access model.
 *
 * The service owns user bootstrap, password verification, and lookup helpers.
 * It intentionally keeps the contract small so route middleware can stay thin.
 */

const bcrypt = require("bcryptjs");
const config = require("../../config.js");
const mongoConnection = require("../db/mongoConnection.js");
const { User } = require("../models.js");

const SALT_ROUNDS = 10;

/**
 * Ensure Mongoose is connected before auth operations touch the users model.
 */
async function ensureConnection() {
  await mongoConnection.connect(config.MONGO_DB_NAME);
}

/**
 * Create the first admin user if one does not already exist.
 * The operation is idempotent by username to support repeatable bootstrap runs.
 */
async function createAdmin({ username, password }) {
  await ensureConnection();

  const normalizedUsername = typeof username === "string" ? username.trim() : "";
  const normalizedPassword = typeof password === "string" ? password : "";

  if (!normalizedUsername) {
    throw new Error("username is required");
  }
  if (!normalizedPassword) {
    throw new Error("password is required");
  }

  const existing = await User.findOne({ username: normalizedUsername }).exec();
  if (existing) {
    return existing;
  }

  const passwordHash = await bcrypt.hash(normalizedPassword, SALT_ROUNDS);
  return User.create({
    username: normalizedUsername,
    passwordHash,
    role: "admin",
    isActive: true,
  });
}

/**
 * Validate a username/password pair and return the matching active admin.
 */
async function authenticate({ username, password }) {
  await ensureConnection();

  const normalizedUsername = typeof username === "string" ? username.trim() : "";
  const normalizedPassword = typeof password === "string" ? password : "";

  if (!normalizedUsername || !normalizedPassword) {
    return null;
  }

  const user = await User.findOne({ username: normalizedUsername }).exec();
  if (!user || !user.isActive || user.role !== "admin") {
    return null;
  }

  const matches = await bcrypt.compare(normalizedPassword, user.passwordHash);
  if (!matches) {
    return null;
  }

  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

/**
 * Load the admin user for a session-backed request.
 */
async function findUserById(id) {
  await ensureConnection();
  if (!id) {
    return null;
  }
  return User.findById(id).lean().exec();
}

module.exports = {
  createAdmin,
  authenticate,
  findUserById,
};
