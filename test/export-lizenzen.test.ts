import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { blueprintExportieren } from '../src/export.js';
import { FIGUREN } from '../seite/illustrationen/namen.js';

it('liefert im einzelnen HTML-Dokument nur die benötigten Lizenztexte aus', async () => {
  const ordner = await mkdtemp(join(tmpdir(), 'grill-export-'));
  try {
    for (const mitFigur of [false, true]) {
      await blueprintExportieren(ordner, {
        vorhaben: 'Beispiel', idee: mitFigur ? FIGUREN[0] : '', runden: [], runde: null,
        zurueckgestellt: [], gliederung: [], offeneFragen: [], begriffe: [], adrs: [],
      });
      const html = await readFile(join(ordner, 'blueprint.html'), 'utf8');
      const abschnitt = /<details id="lizenzen"[^>]*>([^]*?)<\/details>/.exec(html)?.[1] ?? '';
      expect(abschnitt).toContain('Copyright (c) 2026 Alexis Papathanassopoulos');
      expect(abschnitt.match(/SIL OPEN FONT LICENSE Version 1\.1/g)).toHaveLength(5);
      for (const name of ['Caveat', 'Fraunces', 'Inter', 'JetBrains Mono', 'Nunito', 'Lucide Icons and Contributors', 'Feather']) {
        expect(abschnitt).toContain(name);
      }
      expect(abschnitt.includes('Open Doodles')).toBe(mitFigur);
      expect(abschnitt.includes('Copyright (c) 2020 Luna')).toBe(mitFigur);
      expect(abschnitt).not.toContain('Anthropic, PBC');
      expect(html).not.toMatch(/<(?:script|link|img)\b[^>]*\b(?:src|href)=/i);
    }
  } finally {
    await rm(ordner, { recursive: true, force: true });
  }
});
