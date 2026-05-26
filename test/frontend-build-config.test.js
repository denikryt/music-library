/**
 * Verifies that frontend source changes can be built into the production asset
 * directory served by the Express runtime.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..');

/**
 * Read a repository JSON file so tests can validate developer-facing runtime
 * contracts without invoking long-running servers.
 */
function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, relativePath), 'utf8'));
}

test('root package exposes a production frontend build command', () => {
  const pkg = readJson('package.json');

  // The production server serves client/dist, so a root build command must be
  // available after merging frontend source changes and before `npm start`.
  assert.equal(pkg.scripts.build, 'vite build --config client/vite.config.js');
  assert.match(pkg.scripts.dev, /^vite .*--config client\/vite\.config\.js/);
  assert.match(pkg.scripts.preview, /^vite preview .*--config client\/vite\.config\.js/);

  assert.ok(pkg.devDependencies.vite, 'vite must be installed for npm run build');
  assert.ok(pkg.devDependencies['@vitejs/plugin-vue'], 'Vue SFCs must compile during build');
  assert.ok(pkg.devDependencies['@tailwindcss/vite'], 'Tailwind CSS must compile during build');
});

test('Vite config builds the client app into the directory served by Express', () => {
  const viteConfig = fs.readFileSync(path.join(repoRoot, 'client/vite.config.js'), 'utf8');
  const serverApp = fs.readFileSync(path.join(repoRoot, 'src/app.js'), 'utf8');

  // The Vite root must be pinned to client/ because npm scripts run from the
  // repository root while client/index.html owns the browser entry point.
  assert.match(viteConfig, /root:\s*clientRoot/);
  assert.match(viteConfig, /outDir:\s*'dist'/);
  assert.match(viteConfig, /emptyOutDir:\s*true/);

  // Keep the build output and the Express static directory locked together so
  // production does not keep serving stale ignored assets after source changes.
  assert.match(serverApp, /\.\.\/client\/dist/);
});
