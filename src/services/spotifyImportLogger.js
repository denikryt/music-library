/**
 * File-backed logger for Spotify import runtime actions.
 *
 * The Spotify import flow is triggered from the web UI, so stdout is often not
 * enough to diagnose what happened after one button click. This logger mirrors
 * every key action to both console output and one append-only log file.
 */

const fs = require("node:fs");
const path = require("node:path");
const config = require("../../config.js");

/**
 * Format one runtime log line with a stable timestamp and feature prefix.
 */
function formatSpotifyImportLine(level, message) {
  return `${new Date().toISOString()} [spotify-import] ${level.toUpperCase()} ${message}`;
}

/**
 * Append one log line to the configured file path.
 *
 * The implementation uses synchronous writes on purpose because the import flow
 * is low-volume and admin-triggered; keeping logging deterministic is more
 * important here than optimizing for throughput.
 */
function appendSpotifyImportLine(line) {
  const logPath = path.resolve(process.cwd(), config.SPOTIFY_IMPORT_LOG_PATH);
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.appendFileSync(logPath, `${line}\n`, "utf8");
}

/**
 * Mirror one message to stdout/stderr and the persistent Spotify log file.
 *
 * Logging must never break the import flow. If file writing fails, the logger
 * falls back to stderr so the operator still sees the failure mode.
 */
function writeSpotifyImportLog(level, message, error = null) {
  if (!config.SPOTIFY_IMPORT_DEBUG) {
    return;
  }

  const line = formatSpotifyImportLine(level, message);

  if (level === "error") {
    console.error(line);
    if (error) {
      console.error(error);
    }
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }

  try {
    appendSpotifyImportLine(line);
    if (error) {
      appendSpotifyImportLine(String(error?.stack || error?.message || error));
    }
  } catch (loggingError) {
    console.error(
      `${formatSpotifyImportLine("error", "Failed to write Spotify import log file")}\n`
      + `${String(loggingError?.stack || loggingError)}`,
    );
  }
}

/**
 * Expose level-specific helpers so callers keep intent explicit.
 */
const spotifyImportLogger = {
  info(message) {
    writeSpotifyImportLog("info", message);
  },

  warn(message) {
    writeSpotifyImportLog("warn", message);
  },

  error(message, error = null) {
    writeSpotifyImportLog("error", message, error);
  },
};

module.exports = {
  spotifyImportLogger,
};
