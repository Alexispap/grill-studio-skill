// @ts-check
// Steht in blueprint.html an der Stelle von daten.js (scripts/bauen.mjs): Der Export bettet nur die Symbole ein, die der
// Blueprint benutzt, als JSON im Element #symbole (src/export.ts).

/** @type {Record<string, string>} */
export const SYMBOLDATEN = JSON.parse(document.getElementById('symbole')?.textContent || '{}');
