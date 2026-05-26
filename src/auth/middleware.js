/**
 * Session and route middleware for the admin-only auth layer.
 *
 * The middleware now protects API-style routes only.
 * The Vue frontend owns browser navigation and decides which screens to show.
 */

const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const config = require("../../config.js");
const mongoConnection = require("../db/mongoConnection.js");

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function rejectUnauthorized(req, res) {
  return res.status(401).json({ error: "Unauthorized" });
}

/**
 * Build the session middleware using Mongo-backed storage.
 */
function createSessionMiddleware() {
  return session({
    name: "music-library.sid",
    secret: config.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      // `auto` keeps localhost HTTP usable while still marking cookies secure
      // on real HTTPS requests in production deployments.
      secure: process.env.NODE_ENV === "production" ? "auto" : false,
      sameSite: "lax",
      maxAge: SESSION_TTL_SECONDS * 1000,
    },
    store: MongoStore.create({
      clientPromise: mongoConnection.connect(config.MONGO_DB_NAME).then(connection => connection.getClient()),
      collectionName: config.MONGODB_COLLECTION_SESSIONS,
      ttl: SESSION_TTL_SECONDS,
    }),
  });
}

/**
 * Attach the authenticated admin to the request and template locals.
 * Downstream handlers can rely on `req.authUser` instead of reloading state.
 */
function createAttachAuthLocals(authService) {
  return async function attachAuthLocals(req, res, next) {
    res.locals.authUser = null;
    res.locals.isAuthenticated = false;
    res.locals.isAdmin = false;

    try {
      const userId = req.session?.userId;
      if (!userId) {
        return next();
      }

      const user = await authService.findUserById(userId);
      if (!user || !user.isActive || user.role !== "admin") {
        if (req.session) {
          req.session.userId = null;
        }
        return next();
      }

      req.authUser = user;
      res.locals.authUser = user;
      res.locals.isAuthenticated = true;
      res.locals.isAdmin = true;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

/**
 * Allow only authenticated admins through to mutation routes and admin pages.
 */
function requireAdmin(req, res, next) {
  if (!req.authUser || req.authUser.role !== "admin" || !req.authUser.isActive) {
    return rejectUnauthorized(req, res);
  }
  return next();
}

module.exports = {
  createSessionMiddleware,
  createAttachAuthLocals,
  requireAdmin,
};
