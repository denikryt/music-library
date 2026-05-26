/**
 * Spotify import HTTP controller.
 *
 * The controller keeps OAuth/session flow explicit and delegates all Spotify
 * network and persistence work to dedicated services.
 */

const config = require("../../config.js");
const { spotifyOAuthService } = require("../services/spotifyOAuthService.js");
const { spotifyImportService } = require("../services/spotifyImportService.js");
const { spotifyImportLogger } = require("../services/spotifyImportLogger.js");

const SESSION_STATE_KEY = "spotifyImportOAuthState";
const SESSION_STATUS_KEY = "spotifyImportStatus";
const SESSION_REFRESH_TOKEN_KEY = "spotifyImportRefreshToken";

/**
 * Build the frontend return target for one finished Spotify import callback.
 */
function buildFrontendImportRedirect(marker = "done") {
  const path = `/tracks?spotifyImport=${encodeURIComponent(marker)}`;
  if (process.env.NODE_ENV === "production") {
    return path;
  }
  return `${config.FRONTEND_DEV_ORIGIN}${path}`;
}

/**
 * Build one summary payload safe for the SPA status endpoint.
 */
function buildImportStatusPayload(status, summary = {}) {
  return {
    status,
    completedAt: new Date().toISOString(),
    tracks: summary.tracks || { created: 0, skipped: 0 },
    albums: summary.albums || { created: 0, skipped: 0 },
    errors: summary.errors || {},
  };
}

const spotifyImportController = {
  /**
   * Start one admin-only Spotify OAuth import flow.
   */
  async startImport(req, res) {
    try {
      const state = spotifyOAuthService.generateState();
      req.session[SESSION_STATE_KEY] = state;
      req.session[SESSION_STATUS_KEY] = null;
      const username = req.authUser?.username || "unknown-admin";
      spotifyImportLogger.info(`OAuth start requested by ${username}`);

      return res.json({
        authorizationUrl: spotifyOAuthService.buildAuthorizationUrl({ state }),
      });
    } catch (error) {
      spotifyImportLogger.error("Failed to start OAuth flow", error);
      const message = error?.message === "Spotify import is not configured"
        ? error.message
        : "Failed to start Spotify import";
      const status = message === "Spotify import is not configured" ? 503 : 500;
      return res.status(status).json({ error: message });
    }
  },

  /**
   * Complete one Spotify OAuth callback and run the import.
   */
  async handleCallback(req, res) {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const username = req.authUser?.username || "unknown-admin";

    if (!code) {
      spotifyImportLogger.warn("Callback rejected: missing Spotify OAuth code");
      return res.status(400).json({ error: "Missing Spotify OAuth code" });
    }

    if (!state || state !== req.session[SESSION_STATE_KEY]) {
      spotifyImportLogger.warn(`Callback rejected for ${username}: invalid OAuth state`);
      return res.status(400).json({ error: "Invalid Spotify OAuth state" });
    }

    try {
      spotifyImportLogger.info(`OAuth callback accepted for ${username}; starting import`);
      const tokenPayload = await spotifyOAuthService.exchangeCodeForTokens({ code });
      const summary = await spotifyImportService.importLibrary({
        accessToken: tokenPayload.access_token,
      });
      const importStatus = Object.keys(summary.errors || {}).length ? "completed-with-errors" : "completed";

      if (tokenPayload.refresh_token) {
        req.session[SESSION_REFRESH_TOKEN_KEY] = tokenPayload.refresh_token;
      }

      req.session[SESSION_STATE_KEY] = null;
      req.session[SESSION_STATUS_KEY] = buildImportStatusPayload(importStatus, summary);
      spotifyImportLogger.info(
        `Import ${importStatus} for ${username}: `
        + `tracks(created=${summary.tracks.created}, skipped=${summary.tracks.skipped}) `
        + `albums(created=${summary.albums.created}, skipped=${summary.albums.skipped})`,
      );

      return res.redirect(buildFrontendImportRedirect("done"));
    } catch (error) {
      req.session[SESSION_STATE_KEY] = null;
      req.session[SESSION_STATUS_KEY] = buildImportStatusPayload("error", {
        errors: {
          import: error?.message || "Failed to import Spotify library",
        },
      });
      spotifyImportLogger.error(`Import failed for ${username}`, error);

      return res.redirect(buildFrontendImportRedirect("error"));
    }
  },

  /**
   * Return the last admin-triggered Spotify import summary from the session.
   */
  async getImportStatus(req, res) {
    const status = req.session[SESSION_STATUS_KEY];
    if (!status) {
      spotifyImportLogger.info("Status requested: idle");
      return res.json({ status: "idle", tracks: { created: 0, skipped: 0 }, albums: { created: 0, skipped: 0 }, errors: {} });
    }
    spotifyImportLogger.info(`Status requested: ${status.status}`);
    return res.json(status);
  },
};

module.exports = {
  buildFrontendImportRedirect,
  spotifyImportController,
};
