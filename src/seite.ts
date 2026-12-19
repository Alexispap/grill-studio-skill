// HTTP-Seite des Studios auf 127.0.0.1: liefert die Dateien der Seite aus, schickt ihr den Zustand
// über einen Ereignisstrom (Server-Sent Events) und nimmt ihre Ereignisse per HTTP entgegen.
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GliederungsEintrag } from './gliederung.js';
import type { Adr, Begriff, EigeneAntwort, Entwurf, Rundendaten } from './rundendaten.js';
import type { OffeneFrage } from './seitenleiste.js';
import type { Stand } from './stand.js';

/**
 * Was die Seite über den Ereignisstrom sieht: den Stand des Vorhabens und die laufende Runde.
 * `runde: null` heißt: Claude bereitet die nächste Runde vor, oder das Grilling endete mit „Passt so“ (letztes Rundenergebnis). `zurueckgestellt` nennt die Entscheidungen
 * des Vorhabens, die einmal mit „Später“ zurückgestellt wurden. `skizze` fehlt, bis eine Runde einen Entwurf liefert.
 * `offeneFragen` erscheinen als eigener Abschnitt im Steckbrief; `begriffe` und `adrs` sind alle, die im Grilling
 * bisher entstanden sind. `gliederung` ist der Entscheidungsbaum für die Gliederung links; sie nennt auch, was Zu prüfen
 * ist und worauf eine Entscheidung wartet.
 */
export type Zustand = Stand & {
  runde: Rundendaten | null;
  /** Nur für diesen laufenden Aufruf, auch bei erneut vergebener Rundennummer. */
  rundenId?: string;
  speicherort?: string;
  zurueckgestellt: string[];
  gliederung: GliederungsEintrag[];
  skizze?: Skizze;
  offeneFragen: OffeneFrage[];
  begriffe: Begriff[];
  adrs: Adr[];
};

/**
 * Das Feld `entwurf` der letzten Runde (Bausteine der Produktskizze und Zeilen des Steckbriefs), das stehen bleibt,
 * während Claude die nächste vorbereitet; die IDs der Entscheidungen, deren Teile in Tusche stehen; und die eigenen
 * Antworten, die noch nicht eingezeichnet sind: Der Steckbrief zeigt sie bis dahin in Bleistift. `alteFassung`, wenn der
 * gespeicherte Entwurf aus einer älteren Fassung stammt (Bausteine mit Koordinaten) und sich nicht mehr zeichnen lässt:
 * Dann fehlen die Bausteine.
 */
export type Skizze = { entwurf: Entwurf; inTusche: string[]; eigeneAntworten: EigeneAntwort[]; alteFassung?: true };

/** Antwort des Studios auf ein Ereignis der Seite. */
export type Rueckmeldung = { status: 204 } | { status: 400 | 409 | 500; meldung: string };

/** Was die Seite meldet: eine Runde abschicken, eine Entscheidung wieder öffnen und in der Abschluss-Runde „Passt so“. */
export type Ereignisse = {
  abschicken(eingabe: unknown): Rueckmeldung;
  passtSo(eingabe: unknown): Promise<Rueckmeldung>;
  wiederoeffnen(eingabe: unknown): Rueckmeldung;
};

/** Pfad, unter dem die Seite ein Ereignis per POST meldet. */
const MELDUNGEN = new Map<string, keyof Ereignisse>([
  ['/abschicken', 'abschicken'],
  ['/passt-so', 'passtSo'],
  ['/wiederoeffnen', 'wiederoeffnen'],
]);

export type Seite = {
  url: string;
  /** Ob gerade eine Seite das Studio zeigt, d. h. den Ereignisstrom offen hat. */
  verbunden(): boolean;
  zeigen(zustand: Zustand): void;
  schliessen(): Promise<void>;
};

// Aus src/ wie aus dist/ liegt die Seite eine Ebene höher in seite/.
const VERZEICHNIS = fileURLToPath(new URL('../seite/', import.meta.url));

const TYPEN: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const HOECHSTENS_BYTES = 1_000_000;

/** Startet die Seite auf 127.0.0.1; `wunschport` 0 heißt: ein freier Port. Scheitert mit dem Fehler von listen(). */
export async function starteSeite(anfangszustand: Zustand, ereignisse: Ereignisse, wunschport = 0): Promise<Seite> {
  let zustand = anfangszustand;
  const zuhoerer = new Set<ServerResponse>();

  const server = createServer((anfrage, antwort) => {
    void bearbeiten(anfrage, antwort).catch(() => {
      if (!antwort.headersSent) antwort.writeHead(500);
      antwort.end();
    });
  });

  // Nur Anfragen an die eigene Adresse: schützt vor DNS-Rebinding. Wird nach listen() gesetzt.
  let eigeneHosts = new Set<string>();

  async function bearbeiten(anfrage: IncomingMessage, antwort: ServerResponse) {
    if (!eigeneHosts.has(anfrage.headers.host ?? '')) return void antwort.writeHead(403).end();
    const pfad = new URL(anfrage.url ?? '/', 'http://127.0.0.1').pathname;
    if (anfrage.method === 'GET' && pfad === '/ereignisse') return ereignisstrom(anfrage, antwort);
    if (anfrage.method === 'GET') return dateiAusliefern(pfad, antwort);
    const meldung = anfrage.method === 'POST' ? MELDUNGEN.get(pfad) : undefined;
    if (meldung) {
      // Fremde Webseiten dürfen keine Ereignisse melden; JSON erzwingt bei ihnen eine CORS-Vorabfrage.
      const { origin } = anfrage.headers;
      if (origin !== undefined && !eigeneHosts.has(origin.replace(/^http:\/\//, ''))) {
        return void antwort.writeHead(403).end();
      }
      if (!anfrage.headers['content-type']?.startsWith('application/json')) return void antwort.writeHead(415).end();
      return rueckmelden(antwort, await ereignisse[meldung](await jsonLesen(anfrage)));
    }
    antwort.writeHead(405).end();
  }

  function ereignisstrom(anfrage: IncomingMessage, antwort: ServerResponse) {
    antwort.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    antwort.write(alsEreignis(zustand));
    zuhoerer.add(antwort);
    anfrage.on('close', () => zuhoerer.delete(antwort));
  }

  await new Promise<void>((bereit, fehler) => {
    server.once('error', fehler);
    server.listen(wunschport, '127.0.0.1', () => {
      server.off('error', fehler);
      bereit();
    });
  });
  const { port } = server.address() as AddressInfo;
  eigeneHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);

  return {
    url: `http://127.0.0.1:${port}/`,
    verbunden: () => zuhoerer.size > 0,
    zeigen(neu) {
      zustand = neu;
      for (const antwort of zuhoerer) antwort.write(alsEreignis(zustand));
    },
    schliessen: () =>
      new Promise((fertig) => {
        server.closeAllConnections();
        server.close(() => fertig());
      }),
  };
}

const alsEreignis = (zustand: Zustand) => `event: zustand\ndata: ${JSON.stringify(zustand)}\n\n`;

function rueckmelden(antwort: ServerResponse, rueckmeldung: Rueckmeldung) {
  if (rueckmeldung.status === 204) antwort.writeHead(204).end();
  else antwort.writeHead(rueckmeldung.status, { 'content-type': 'text/plain; charset=utf-8' }).end(rueckmeldung.meldung);
}

async function jsonLesen(anfrage: IncomingMessage): Promise<unknown> {
  // Erst alle Teile sammeln, dann dekodieren: sonst zerbrechen Umlaute an Teilgrenzen.
  const teile: Buffer[] = [];
  let bytes = 0;
  for await (const teil of anfrage as AsyncIterable<Buffer>) {
    bytes += teil.length;
    if (bytes > HOECHSTENS_BYTES) return undefined;
    teile.push(teil);
  }
  try {
    return JSON.parse(Buffer.concat(teile).toString('utf8')) as unknown;
  } catch {
    return undefined;
  }
}

async function dateiAusliefern(pfad: string, antwort: ServerResponse) {
  const relativ = pfad === '/' ? 'index.html' : decodeURIComponent(pfad.slice(1));
  const datei = normalize(join(VERZEICHNIS, relativ));
  const typ = TYPEN[extname(datei)];
  if (!datei.startsWith(VERZEICHNIS) || datei.endsWith(sep) || !typ) {
    antwort.writeHead(404).end();
    return;
  }
  let inhalt: Buffer;
  try {
    inhalt = await readFile(datei);
  } catch {
    antwort.writeHead(404).end();
    return;
  }
  antwort.writeHead(200, { 'content-type': typ, 'cache-control': 'no-cache' }).end(inhalt);
}
