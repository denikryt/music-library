/**
 * Spotify OAuth helpers for the admin-triggered import flow.
 *
 * The service isolates vendor-specific OAuth URL and token-exchange behavior
 * behind a small contract so controllers can stay focused on session and HTTP
 * concerns. The implementation intentionally uses `axios` directly instead of
 * a Spotify SDK because the current runtime needs only a narrow subset of the
 * Spotify Web API surface.
 */

const crypto = require("node:crypto");
const axios = require("axios");
const config = require("../../config.js");
const { spotifyImportLogger } = require("./spotifyImportLogger.js");

const SPOTIFY_SCOPE = "user-library-read";

/**
 * Create a Spotify OAuth service over the configured accounts endpoint.
 */
function createSpotifyOAuthService({ httpClient } = {}) {
  const client = httpClient || axios.create({
    baseURL: config.SPOTIFY_ACCOUNTS_BASE_URL,
    timeout: 30_000,
  });

  /**
   * Ensure the minimum Spotify client configuration is present.
   */
  function assertConfigured() {
    if (!config.SPOTIFY_CLIENT_ID || !config.SPOTIFY_CLIENT_SECRET || !config.SPOTIFY_REDIRECT_URI) {
      throw new Error("Spotify import is not configured");
    }
  }

  /**
   * Generate one random OAuth state token for session-bound CSRF protection.
   */
  function generateState() {
    return crypto.randomBytes(16).toString("hex");
  }

  /**
   * Build the admin-facing Spotify authorization URL.
   */
  function buildAuthorizationUrl({ state }) {
    assertConfigured();

    const authorizationUrl = new URL("/authorize", config.SPOTIFY_ACCOUNTS_BASE_URL);
    authorizationUrl.searchParams.set("response_type", "code");
    authorizationUrl.searchParams.set("client_id", config.SPOTIFY_CLIENT_ID);
    authorizationUrl.searchParams.set("scope", SPOTIFY_SCOPE);
    authorizationUrl.searchParams.set("redirect_uri", config.SPOTIFY_REDIRECT_URI);
    authorizationUrl.searchParams.set("state", state);
    return authorizationUrl.toString();
  }

  /**
   * Exchange one Spotify callback code for an access token pair.
   */
  async function exchangeCodeForTokens({ code }) {
    assertConfigured();
    spotifyImportLogger.info("Exchanging Spotify OAuth code for access token");

    const credentials = Buffer
      .from(`${config.SPOTIFY_CLIENT_ID}:${config.SPOTIFY_CLIENT_SECRET}`)
      .toString("base64");

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: config.SPOTIFY_REDIRECT_URI,
    });

    const { data } = await client.post("/api/token", body.toString(), {
      headers: {
        authorization: `Basic ${credentials}`,
        "content-type": "application/x-www-form-urlencoded",
      },
    });
    spotifyImportLogger.info("Spotify token exchange succeeded");

    return data;
  }

  return {
    generateState,
    buildAuthorizationUrl,
    exchangeCodeForTokens,
  };
}

const spotifyOAuthService = createSpotifyOAuthService();

module.exports = {
  SPOTIFY_SCOPE,
  createSpotifyOAuthService,
  spotifyOAuthService,
};
