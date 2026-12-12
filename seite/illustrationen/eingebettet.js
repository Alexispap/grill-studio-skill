// @ts-check
// Steht in blueprint.html an der Stelle von daten.js (scripts/bauen.mjs): Der Export bettet nur die Illustrationen ein,
// die der Blueprint benutzt, als JSON im Element #illustrationen (src/export.ts).

/** @type {Record<string, unknown>} */
export const ILLUSTRATIONSDATEN = JSON.parse(document.getElementById('illustrationen')?.textContent || '{}');
