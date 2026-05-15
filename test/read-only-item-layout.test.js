/**
 * Read-only detail layout tests.
 *
 * The guest detail screen should present item metadata as display sections
 * rather than editable form controls. These tests protect the section-building
 * contract that the Vue read-only layout consumes.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Load the ESM read-only layout helper from the client bundle context.
 */
async function loadReadOnlyLayoutModule() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, "../client/src/utils/readOnlyItemSections.js"),
  ).href;

  return import(moduleUrl);
}

test("track read-only sections include lyrics metadata while album sections do not", async () => {
  const { buildReadOnlyItemSections } = await loadReadOnlyLayoutModule();

  const trackSections = buildReadOnlyItemSections({
    type: "track",
    name: "Sikuri",
    artist: "Chacaltaya",
    album_name: "El Zenit Supremo de Todo Es Nada",
    lyrics: "sample lyrics",
    lyrics_source: "https://lyrics.example.com",
    notes: "guest notes",
  });

  const albumSections = buildReadOnlyItemSections({
    type: "album",
    name: "Music Of The Andes",
    artist: "Ensemble Pachamama",
    notes: "album notes",
  });

  const trackLabels = trackSections.flatMap(section => section.rows.map(row => row.label));
  const albumLabels = albumSections.flatMap(section => section.rows.map(row => row.label));

  assert.equal(trackLabels.includes("Lyrics"), true);
  assert.equal(trackLabels.includes("Lyrics Source"), true);
  assert.equal(albumLabels.includes("Lyrics"), false);
  assert.equal(albumLabels.includes("Lyrics Source"), false);
});
