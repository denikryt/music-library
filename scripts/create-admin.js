/**
 * CLI bootstrap for the first admin account.
 *
 * Usage:
 *   ADMIN_USERNAME=admin ADMIN_PASSWORD=secret npm run create-admin
 */

const authService = require("../src/auth/service.js");

/**
 * Read bootstrap credentials from env so the command stays non-interactive.
 */
function readBootstrapConfig() {
  const username = typeof process.env.ADMIN_USERNAME === "string"
    ? process.env.ADMIN_USERNAME.trim()
    : "";
  const password = typeof process.env.ADMIN_PASSWORD === "string"
    ? process.env.ADMIN_PASSWORD
    : "";

  if (!username || !password) {
    throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD are required");
  }

  return { username, password };
}

async function main() {
  const { username, password } = readBootstrapConfig();
  const user = await authService.createAdmin({ username, password });
  console.log(`Admin ready: ${user.username}`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
