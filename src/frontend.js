/**
 * Frontend handoff middleware for the Vue application.
 *
 * The backend now owns API/auth/webhook behavior only. Browser navigation is
 * handed to the Vue frontend: production serves the built bundle, while local
 * development redirects to the Vite dev server.
 */

const fs = require("fs");
const path = require("path");
const config = require("../config.js");

const CLIENT_DIST_DIR = path.join(__dirname, "../client/dist");
const CLIENT_DIST_INDEX = path.join(CLIENT_DIST_DIR, "index.html");

/**
 * Identify requests that should be handled by the frontend application.
 *
 * API, webhook, and bot routes stay on the backend. Everything else that looks
 * like browser navigation becomes frontend responsibility.
 */
function isFrontendNavigationRequest(req) {
  if (!req || !["GET", "HEAD"].includes(req.method)) {
    return false;
  }

  const requestPath = typeof req.path === "string" ? req.path : "";
  if (
    requestPath.startsWith("/api/") ||
    requestPath.startsWith("/discord/") ||
    requestPath.startsWith("/bot")
  ) {
    return false;
  }

  // Legacy asset URLs should fail naturally once the old frontend is removed
  // instead of being masked by the SPA redirect.
  if (/\.[a-z0-9]+$/i.test(requestPath)) {
    return false;
  }

  return true;
}

/**
 * Redirect dev/test browser requests to the Vite app and serve the built SPA
 * bundle in production.
 */
function createFrontendMiddleware() {
  return function frontendMiddleware(req, res, next) {
    if (!isFrontendNavigationRequest(req)) {
      return next();
    }

    if (process.env.NODE_ENV === "production") {
      if (!fs.existsSync(CLIENT_DIST_INDEX)) {
        return res.status(503).send("Frontend build is missing");
      }

      return res.sendFile(CLIENT_DIST_INDEX);
    }

    return res.redirect(`${config.FRONTEND_DEV_ORIGIN}${req.originalUrl}`);
  };
}

module.exports = {
  createFrontendMiddleware,
  isFrontendNavigationRequest,
};
