/**
 * Express application factory.
 *
 * Tests use this module directly so the server can be exercised without
 * opening a real TCP listener. Production startup delegates to the same app.
 */

const express = require("express");
const path = require("path");
const { createRouter } = require("./router.js");
const config = require("../config.js");
const mongoConnection = require("./db/mongoConnection.js");
const authService = require("./auth/service.js");
const { createFrontendMiddleware } = require("./frontend.js");
const {
  createSessionMiddleware,
  createAttachAuthLocals,
  requireAdmin,
} = require("./auth/middleware.js");

// Connect Mongo as soon as the app module is loaded so DB tests can reset the
// temporary database before the first request path is exercised.
mongoConnection.connect(config.MONGO_DB_NAME).catch((error) => {
  console.error("Failed to connect MongoDB during app bootstrap:", error);
});

/**
 * Build login and admin dashboard handlers around the auth service.
 */
function createAuthController() {
  return {
    /**
     * Create a session when valid admin credentials are provided.
     *
     * The SPA consumes this JSON payload directly and handles all user-facing
     * navigation after the backend confirms the session.
     */
    async login(req, res) {
      const username = typeof req.body.username === "string" ? req.body.username : "";
      const password = typeof req.body.password === "string" ? req.body.password : "";
      const nextPath = typeof req.body.next === "string" ? req.body.next : "";

      const user = await authService.authenticate({ username, password });
      if (!user) {
        return res.status(401).json({ error: "Invalid username or password" });
      }

      req.session.userId = String(user._id);
      const safeNextPath = nextPath.startsWith("/edit/")
        || nextPath.startsWith("/post/")
        ? nextPath
        : "/tracks";
      return res.json({
        authenticated: true,
        user: {
          username: user.username,
          role: user.role,
        },
        redirectPath: safeNextPath,
      });
    },

    /**
     * Tear down the current session and confirm logout to the SPA.
     */
    logout(req, res) {
      req.session.destroy(() => {
        res.clearCookie("music-library.sid");
        res.json({
          authenticated: false,
          user: null,
          redirectPath: "/login",
        });
      });
    },

    /**
     * Expose lightweight session state for clients that need to hide admin UI.
     */
    getSession(_req, res) {
      if (!res.locals.isAuthenticated || !res.locals.authUser) {
        return res.json({ authenticated: false, user: null });
      }

      return res.json({
        authenticated: true,
        user: {
          username: res.locals.authUser.username,
          role: res.locals.authUser.role,
        },
      });
    },
  };
}

/**
 * Create the configured Express app instance.
 */
function createApp() {
  const app = express();
  const authController = createAuthController();

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(createSessionMiddleware());
  app.use(createAttachAuthLocals(authService));

  app.use(createRouter({
    requireAdmin,
    authController,
  }));

  if (process.env.NODE_ENV === "production") {
    app.use(express.static(path.join(__dirname, "../client/dist")));
  }

  app.use(createFrontendMiddleware());

  return app;
}

module.exports = {
  createApp,
};
