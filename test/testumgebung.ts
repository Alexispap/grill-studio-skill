// Spricht mit dem Studio-Server wie Claude (MCP-Client im selben Prozess)
// und wie die Seite (Ereignisstrom und HTTP-Ereignisse).
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { RequestOptions } from '@modelcontextprotocol/sdk/shared/protocol.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { erstelleStudio, type StudioOptionen } from '../src/studio.js';
import type { Abgabe, Rundendaten, Rundenergebnis, Wahl } from '../src/rundendaten.js';
import type { Zustand } from '../src/seite.js';
import type { Stand } from '../src/stand.js';

export type Werkzeugantwort = { text: string; fehler: boolean };

/** Der Text, den ein Werkzeug an Claude zurückgibt. */
export const textAus = (ergebnis: CallToolResult) => ergebnis.content.map((c) => (c.type === 'text' ? c.text : '')).join('');

/** Eine vollständige Abgabe: je Entscheidung der Key der gewählten Option, eine eigene Antwort oder „Später“. */
export const abgabe = (runde: number, wahl: Record<string, string | Wahl>): Abgabe => ({
  runde,
  antworten: Object.entries(wahl).map(([entscheidung, w]) =>
    typeof w === 'string' ? { entscheidung, option: w } : { entscheidung, ...w },
  ),
});

export const spaeter = { spaeter: true } as const;

/** Ein frischer, leerer Ordner, der für ein Repo steht, in dem gegrillt wird. */
export const leererOrdner = () => mkdtemp(join(tmpdir(), 'grill-studio-'));

/** Wie ein MCP-Client den Aufruf führt: abbrechen, Fortschritt empfangen, Leerlauf-Frist. */
export type Aufrufoptionen = Pick<RequestOptions, 'signal' | 'onprogress' | 'timeout' | 'resetTimeoutOnProgress'>;

/**
 * Startet das Studio wie server.ts, nur mit Testwerten für die Systemgrenzen. Statt eines Browsers
 * notiert es die URLs, die es im Standardbrowser öffnen würde, in `geoeffnet`. Ohne `repo` bekommt es
 * einen eigenen leeren Ordner, der beim Schließen wieder verschwindet; so schreibt kein Test ins echte Repo.
 */
export async function studioStarten({
  repo: vorgegeben,
  ...optionen
}: Omit<StudioOptionen, 'imBrowserOeffnen' | 'repo'> & { repo?: string } = {}) {
  const repo = vorgegeben ?? (await leererOrdner());
  const geoeffnet: string[] = [];
  const studio = erstelleStudio({ ...optionen, repo, imBrowserOeffnen: (url) => geoeffnet.push(url) });
  const [clientSeite, serverSeite] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0' });
  /** Protokollfehler, die der Client bemerkt, z. B. Fortschritt zu einem schon beendeten Aufruf. */
  const clientFehler: Error[] = [];
  client.onerror = (fehler) => clientFehler.push(fehler);
  await studio.mcp.connect(serverSeite);
  await client.connect(clientSeite);

  async function aufrufen(name: string, args: unknown, optionen?: Aufrufoptionen): Promise<Werkzeugantwort> {
    const ergebnis = (await client.callTool(
      { name, arguments: args as Record<string, unknown> },
      undefined,
      optionen,
    )) as CallToolResult;
    return { text: textAus(ergebnis), fehler: ergebnis.isError === true };
  }

  async function erwarteErfolg(name: string, args: unknown, optionen?: Aufrufoptionen) {
    const antwort = await aufrufen(name, args, optionen);
    if (antwort.fehler) throw new Error(`${name} meldet einen Fehler: ${antwort.text}`);
    return JSON.parse(antwort.text) as unknown;
  }

  return {
    repo,
    aufrufen,
    geoeffnet,
    clientFehler,
    oeffnen: async (args: { vorhaben: string; idee: string; standardbrowser?: boolean }) =>
      (await erwarteErfolg('studio_open', args)) as { url: string; fortgesetzt: boolean; stand?: Stand },
    /** Startet studio_round; das Versprechen erfüllt sich erst, wenn die Seite die Runde abschickt. */
    runde: async (daten: Rundendaten, optionen?: Aufrufoptionen) =>
      (await erwarteErfolg('studio_round', daten, optionen)) as Extract<Rundenergebnis, { art: 'antworten' }>,
    /** Startet studio_round mit einer Abschluss-Runde; sie endet mit „Passt so“ oder einer wieder geöffneten Entscheidung. */
    abschluss: async (daten: Rundendaten, optionen?: Aufrufoptionen) =>
      (await erwarteErfolg('studio_round', daten, optionen)) as Rundenergebnis,
    schliessen: async () => {
      await client.close();
      await studio.schliessen();
      if (vorgegeben === undefined) await rm(repo, { recursive: true, force: true });
    },
  };
}

export async function seiteVerbinden(url: string) {
  const abbruch = new AbortController();
  const antwort = await fetch(new URL('/ereignisse', url), {
    headers: { accept: 'text/event-stream' },
    signal: abbruch.signal,
  });
  if (!antwort.ok || !antwort.body) throw new Error(`Ereignisstrom antwortet mit ${antwort.status}`);

  const eingegangen: Zustand[] = [];
  const wartende: ((z: Zustand) => void)[] = [];
  const leser = antwort.body.pipeThrough(new TextDecoderStream()).getReader();
  void (async () => {
    let puffer = '';
    try {
      for (;;) {
        const { value, done } = await leser.read();
        if (done) return;
        puffer += value;
        let ende: number;
        while ((ende = puffer.indexOf('\n\n')) >= 0) {
          const block = puffer.slice(0, ende);
          puffer = puffer.slice(ende + 2);
          const daten = block
            .split('\n')
            .filter((zeile) => zeile.startsWith('data:'))
            .map((zeile) => zeile.slice(5).trimStart())
            .join('\n');
          if (!daten) continue;
          const zustand = JSON.parse(daten) as Zustand;
          const warten = wartende.shift();
          if (warten) warten(zustand);
          else eingegangen.push(zustand);
        }
      }
    } catch {
      // Strom wurde geschlossen.
    }
  })();

  return {
    naechsterZustand: (): Promise<Zustand> => {
      const schon = eingegangen.shift();
      return schon ? Promise.resolve(schon) : new Promise((erfuellen) => wartende.push(erfuellen));
    },
    abschicken: (abgabe: unknown) =>
      fetch(new URL('/abschicken', url), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(abgabe),
      }),
    schliessen: () => abbruch.abort(),
  };
}

/** Wartet, bis die Seite Runde `nummer` zeigt, d. h. bis studio_round die Runde übernommen hat. */
export async function rundeAngezeigt(url: string, nummer: number) {
  const seite = await seiteVerbinden(url);
  try {
    while ((await seite.naechsterZustand()).runde?.runde !== nummer);
  } finally {
    seite.schliessen();
  }
}
