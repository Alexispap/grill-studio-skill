// Das Baustein-Vokabular der Produktskizze (ADR 0002 und 0004): Claude beschreibt jede Ansicht als Baum aus diesen
// Bausteinen, ohne Positionen und Maße; die Seite ordnet an. Hier steht, welche Typen es gibt, welche Felder jeder
// kennt und was worunter hängen darf. Der Zeichen-Baukasten der Seite (seite/baukasten.js) zeichnet genau diese Typen,
// der Skill nennt sie Claude (skills/grill-studio/bausteine.md).
import { z } from 'zod';
import { mitKennungen } from '../seite/bausteine.js';
import { tageIm } from '../seite/monat.js';
import { grafikLesen } from '../seite/grafik.js';
import { FIGUREN } from '../seite/illustrationen/namen.js';
import { MOTIVE } from '../seite/insel.js';
import { SYMBOLNAMEN } from '../seite/symbole/namen.js';

export const FENSTERARTEN = ['browser', 'app', 'handy', 'meeting', 'terminal'] as const;
export const DIAGRAMMFORMEN = ['balken', 'linie', 'kreis'] as const;
export const STATUSWERTE = ['info', 'erfolg', 'warnung', 'fehler'] as const;
export const TRENDS = ['auf', 'ab', 'gleich'] as const;
export const AUFNAHMEN = ['landschaft', 'portraet', 'produkt', 'stadt', 'essen', 'raum'] as const;
export const FORMATE = ['quer', 'hoch', 'quadrat', 'breit'] as const;

/** Die Bibliothek hat einige hundert Symbole: Die Meldung nennt den Ort der Liste statt aller Namen. */
const SYMBOL_ERWARTET = 'den Namen eines Symbols; alle stehen in bausteine.md unter „Symbole“';

const kurz = z.string().trim().min(1);
const ja = z.literal(true);
const satzteil = z.union([
  z.string().min(1),
  z.strictObject({ text: z.string().min(1), entscheidung: z.string().min(1).optional(), id: z.string().min(1).optional() }),
]);

/** Jedes Feld heißt bei allen Bausteinen gleich und nimmt überall dieselbe Art von Wert. */
const FELDER = {
  text: { schema: kurz, erwartet: 'einen Text' },
  titel: { schema: kurz, erwartet: 'einen Text' },
  zusatz: { schema: kurz, erwartet: 'einen Text' },
  beschriftung: { schema: kurz, erwartet: 'einen Text' },
  wert: { schema: kurz, erwartet: 'einen Text' },
  platzhalter: { schema: kurz, erwartet: 'einen Text' },
  adresse: { schema: kurz, erwartet: 'einen Text' },
  marke: { schema: kurz, erwartet: 'einen Text' },
  eingabe: { schema: kurz, erwartet: 'einen Text' },
  wer: { schema: kurz, erwartet: 'einen Text' },
  zeit: { schema: kurz, erwartet: 'einen Text' },
  name: { schema: kurz, erwartet: 'einen Text' },
  kennzahl: { schema: kurz, erwartet: 'einen Text' },
  symbol: { schema: z.enum(SYMBOLNAMEN), erwartet: SYMBOL_ERWARTET },
  aktion: { schema: z.enum(SYMBOLNAMEN), erwartet: SYMBOL_ERWARTET },
  art: { schema: z.enum(FENSTERARTEN), erwartet: `eines von: ${FENSTERARTEN.join(', ')}` },
  motiv: { schema: z.enum(MOTIVE), erwartet: `eines von: ${MOTIVE.join(', ')}` },
  zeichnung: { schema: z.string().min(1), erwartet: 'eine Zeichnung als SVG-Text: <svg viewBox="0 0 300 200">…</svg>' },
  figur: { schema: z.enum(FIGUREN), erwartet: `eines von: ${FIGUREN.join(', ')}` },
  ebene: { schema: z.number().int().min(1).max(4), erwartet: 'eine ganze Zahl von 1 bis 4' },
  anteil: { schema: z.number().min(0).max(1), erwartet: 'eine Zahl von 0 bis 1' },
  werte: { schema: z.array(kurz).min(2).max(5), erwartet: 'zwei bis fünf Texte' },
  aktiv: { schema: kurz, erwartet: 'einen Text' },
  namen: { schema: z.array(kurz).min(1).max(4), erwartet: 'ein bis vier Kürzel' },
  kopf: { schema: z.array(kurz).min(1).max(6), erwartet: 'ein bis sechs Spaltentitel' },
  zeilen: { schema: z.array(z.array(z.string())).min(1).max(8), erwartet: 'ein bis acht Zeilen, jede eine Liste von Texten' },
  form: { schema: z.enum(DIAGRAMMFORMEN), erwartet: `eines von: ${DIAGRAMMFORMEN.join(', ')}` },
  zahlen: { schema: z.array(z.number().min(0).finite()).min(2).max(12), erwartet: 'zwei bis zwölf Zahlen ab 0' },
  beschriftungen: { schema: z.array(kurz).min(2).max(12), erwartet: 'zwei bis zwölf Texte' },
  orte: { schema: z.array(kurz).min(1).max(6), erwartet: 'ein bis sechs Texte' },
  status: { schema: z.enum(STATUSWERTE), erwartet: `eines von: ${STATUSWERTE.join(', ')}` },
  trend: { schema: z.enum(TRENDS), erwartet: `eines von: ${TRENDS.join(', ')}` },
  aufnahme: { schema: z.enum(AUFNAHMEN), erwartet: `eines von: ${AUFNAHMEN.join(', ')}` },
  format: { schema: z.enum(FORMATE), erwartet: `eines von: ${FORMATE.join(', ')}` },
  monat: { schema: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), erwartet: 'einen Monat in der Form 2026-10' },
  tag: { schema: z.number().int().min(1).max(31), erwartet: 'eine ganze Zahl von 1 bis 31' },
  an: { schema: z.boolean(), erwartet: 'true oder false' },
  breit: { schema: ja, erwartet: 'true' },
  leise: { schema: ja, erwartet: 'true' },
  betont: { schema: ja, erwartet: 'true' },
  klein: { schema: ja, erwartet: 'true' },
  live: { schema: ja, erwartet: 'true' },
  mehrzeilig: { schema: ja, erwartet: 'true' },
  schreibmarke: { schema: ja, erwartet: 'true' },
  verteilt: { schema: ja, erwartet: 'true' },
  markiert: { schema: ja, erwartet: 'true' },
  entsteht: { schema: ja, erwartet: 'true' },
  video: { schema: ja, erwartet: 'true' },
} as const;

type Feld = keyof typeof FELDER;

type Typ = {
  /** Felder, ohne die der Baustein nichts zeigt. */
  pflicht?: readonly Feld[];
  /** Weitere Felder, die er kennt. */
  felder?: readonly Feld[];
  /** `frei`: beliebige Bausteine darunter; eine Liste: nur diese Typen; fehlt: keine Kinder. */
  kinder?: 'frei' | readonly string[];
  /** Ohne Kinder zeigt er nichts. */
  kinderNoetig?: true;
  /** Wo er stehen darf: `wurzel` oder unter diesen Typen; fehlt: unter jedem frei befüllbaren Baustein. */
  ort?: readonly string[];
  /** Sein `text` darf Satzteile mit eigener Entscheidung enthalten. */
  satzteile?: true;
};

const WURZEL = 'wurzel';

/** Alle Bausteintypen. Die Reihenfolge ist die der Übersicht im Skill. */
export const BAUSTEINTYPEN = {
  // Aufbau der Blätter
  schritt: { pflicht: ['titel', 'text'], felder: ['breit'], kinder: 'frei', kinderNoetig: true, ort: [WURZEL] },
  stufe: { felder: ['zeit'], kinder: 'frei', kinderNoetig: true, ort: [WURZEL, 'region'] },
  region: { pflicht: ['titel'], felder: ['zusatz'], kinder: ['stufe'], kinderNoetig: true, ort: [WURZEL] },
  // Rahmen
  fenster: { felder: ['art', 'adresse', 'titel', 'zusatz'], kinder: 'frei' },
  dokument: { pflicht: ['titel'], felder: ['zusatz'], kinder: 'frei' },
  ausschnitt: { pflicht: ['titel'], kinder: 'frei' },
  karte: { felder: ['titel', 'kennzahl', 'zusatz'], kinder: 'frei' },
  // Anordnung
  kopfzeile: { felder: ['marke', 'titel'], kinder: 'frei' },
  stapel: { kinder: 'frei', kinderNoetig: true },
  reihe: { felder: ['verteilt'], kinder: 'frei', kinderNoetig: true },
  spalten: { kinder: 'frei', kinderNoetig: true },
  teilung: { kinder: 'frei', kinderNoetig: true },
  abschnitt: { pflicht: ['titel'], felder: ['zusatz'], kinder: 'frei' },
  abstand: {},
  trenner: { felder: ['text'] },
  // Text
  ueberschrift: { pflicht: ['text'], felder: ['ebene'] },
  text: { pflicht: ['text'], felder: ['leise'], satzteile: true },
  meta: { pflicht: ['text'], satzteile: true },
  punkt: { pflicht: ['text'], felder: ['symbol', 'wer'] },
  zitat: { pflicht: ['text'], felder: ['wer', 'zeit'] },
  verweis: { pflicht: ['text'] },
  code: { pflicht: ['text'] },
  // Bedienung
  feld: { felder: ['beschriftung', 'wert', 'platzhalter', 'symbol', 'mehrzeilig', 'schreibmarke'] },
  button: { felder: ['text', 'symbol', 'betont', 'leise', 'klein'] },
  chip: { pflicht: ['text'], felder: ['symbol', 'live'] },
  schalter: { pflicht: ['text'], felder: ['an'] },
  umschalter: { pflicht: ['werte'], felder: ['aktiv'] },
  reiter: { pflicht: ['werte'], felder: ['aktiv'] },
  zoomleiste: { pflicht: ['werte'], felder: ['aktiv'] },
  fortschritt: { pflicht: ['anteil'], felder: ['text', 'zusatz'] },
  menue: { kinder: ['menuepunkt'], kinderNoetig: true },
  menuepunkt: { pflicht: ['text'], felder: ['symbol'], ort: ['menue'] },
  auswahl: { pflicht: ['wert'], felder: ['beschriftung', 'werte'] },
  datumswahl: { pflicht: ['monat'], felder: ['tag', 'beschriftung', 'platzhalter'] },
  regler: { pflicht: ['anteil'], felder: ['text', 'zusatz'] },
  dialog: { pflicht: ['titel'], felder: ['text'], kinder: 'frei' },
  hinweis: { pflicht: ['text'], felder: ['titel', 'status', 'aktion'] },
  leerzustand: { pflicht: ['titel'], felder: ['text', 'symbol', 'figur'], kinder: 'frei' },
  // Navigation
  navigation: { kinder: ['gruppe', 'ziel'], kinderNoetig: true },
  gruppe: { pflicht: ['titel'], kinder: ['ziel'], kinderNoetig: true, ort: ['navigation'] },
  ziel: { pflicht: ['text'], felder: ['symbol', 'zusatz', 'markiert'], ort: ['navigation', 'gruppe', 'fussleiste'] },
  fussleiste: { kinder: ['ziel'], kinderNoetig: true },
  brotkruemel: { pflicht: ['werte'] },
  schrittfolge: { pflicht: ['werte'], felder: ['aktiv'] },
  // Inhalte
  marke: { pflicht: ['text'] },
  avatar: { pflicht: ['text'], felder: ['name'] },
  avatare: { pflicht: ['namen'], felder: ['text'] },
  liste: { kinder: ['eintrag'], kinderNoetig: true },
  eintrag: { pflicht: ['titel'], felder: ['zusatz', 'symbol', 'aktion'], ort: ['liste'] },
  tabelle: { pflicht: ['kopf', 'zeilen'] },
  ablage: { pflicht: ['titel'], felder: ['zusatz'] },
  datei: { pflicht: ['titel'], felder: ['zusatz', 'symbol', 'anteil'] },
  bild: { felder: ['text', 'symbol'] },
  bildflaeche: { kinder: 'frei' },
  insel: { pflicht: ['titel'], felder: ['text', 'motiv', 'markiert', 'entsteht', 'klein'], kinder: 'frei' },
  szene: { pflicht: ['titel'], felder: ['motiv', 'figur'] },
  chat: { felder: ['titel', 'zusatz', 'eingabe'], kinder: 'frei' },
  blase: { pflicht: ['wer'], felder: ['zeit', 'betont'], kinder: 'frei', kinderNoetig: true },
  kacheln: { kinder: ['kachel'], kinderNoetig: true },
  kachel: { pflicht: ['name'], felder: ['text', 'betont'], ort: ['kacheln'] },
  // Grafiken
  diagramm: { pflicht: ['form', 'zahlen'], felder: ['titel', 'zusatz', 'beschriftungen'] },
  kennwert: { pflicht: ['titel', 'kennzahl'], felder: ['zusatz', 'trend', 'zahlen'] },
  landkarte: { pflicht: ['orte'], felder: ['aktiv'] },
  logo: { pflicht: ['name'], felder: ['zusatz', 'klein'] },
  foto: { felder: ['aufnahme', 'format', 'text'] },
  illustration: { pflicht: ['figur'], felder: ['text', 'klein'] },
  grafik: { pflicht: ['zeichnung'], felder: ['format', 'text'] },
  // Größere Ansichten
  kalender: { pflicht: ['monat'], felder: ['tag'], kinder: ['termin'] },
  termin: { pflicht: ['tag', 'titel'], felder: ['zeit', 'betont'], ort: ['kalender'] },
  kanban: { kinder: ['bahn'], kinderNoetig: true },
  bahn: { pflicht: ['titel'], felder: ['zusatz'], kinder: ['zettel'], ort: ['kanban'] },
  zettel: { pflicht: ['titel'], felder: ['zusatz', 'symbol', 'wer', 'markiert'], ort: ['bahn'] },
  zeitstrahl: { kinder: ['ereignis'], kinderNoetig: true },
  ereignis: { pflicht: ['titel'], felder: ['zeit', 'text', 'symbol', 'betont'], ort: ['zeitstrahl'] },
  editor: { felder: ['titel'], kinder: 'frei' },
  abspieler: { pflicht: ['titel'], felder: ['zusatz', 'anteil', 'zeit', 'video'] },
  preistabelle: { kinder: ['tarif'], kinderNoetig: true },
  tarif: { pflicht: ['titel', 'kennzahl'], felder: ['zusatz', 'text', 'betont'], kinder: 'frei', ort: ['preistabelle'] },
  // Architektur
  knoten: { pflicht: ['titel'], felder: ['symbol'], kinder: ['zeile'] },
  zeile: { pflicht: ['text'], ort: ['knoten'] },
  beispiel: { pflicht: ['text'], felder: ['symbol'] },
} as const satisfies Record<string, Typ>;

export type Bausteintyp = keyof typeof BAUSTEINTYPEN;

/** Die Felder eines Typs, Pflichtfelder zuerst; ohne `typ`, `id`, `entscheidung`, `bestand` und `kinder`, die jeder kennt. */
export function felderVon(typ: Bausteintyp): string[] {
  const t: Typ = BAUSTEINTYPEN[typ];
  return [...(t.pflicht ?? []), ...(t.felder ?? [])];
}

/** Ein Satzteil eines Textes: einfacher Text oder ein Stück, das eine eigene Entscheidung geformt hat. */
export type Textteil = string | { text: string; entscheidung?: string; id?: string };

/** Die Werte der Felder, wie das Schema sie annimmt; `text` darf dazu Satzteile enthalten. */
type Feldwerte = Omit<{ -readonly [F in Feld]?: z.infer<(typeof FELDER)[F]['schema']> }, 'text'> & { text?: string | Textteil[] };

type Gemeinsam = {
  typ: Bausteintyp;
  /** ID der Entscheidung, die diesen Teil geformt hat. */
  entscheidung?: string;
  /** true, wenn es den Teil im Code schon gibt. */
  bestand?: true;
};

/** Ein Baustein, wie Claude ihn schreibt: Die Kennung darf fehlen, das Studio vergibt dann eine aus seinem Platz. */
export type BausteinEingabe = Feldwerte & Gemeinsam & { id?: string; kinder?: BausteinEingabe[] };
/** Ein Baustein, wie Studio und Seite ihn führen: immer mit Kennung. */
export type Baustein = Feldwerte & Gemeinsam & { id: string; kinder?: Baustein[] };
/** Wo ein neuer Baustein einer Änderung hingehört: unter `in` (ohne: als Wurzel), vor `vor` oder nach `nach`, sonst am Ende. */
export type Platz = { in?: string; vor?: string; nach?: string };

const GEMEINSAME_FELDER = ['typ', 'id', 'entscheidung', 'bestand', 'kinder'];
const POSITIONSFELDER = new Set(['geometrie', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'breite', 'hoehe', 'position', 'groesse']);
/** Kennungen, die das Studio aus dem Platz vergibt, enthalten „/“ und „~“; auch sie kommen in der nächsten Runde wieder. */
const KENNUNG = /^[A-Za-z0-9_.~/-]+$/;
/** Tiefer verschachtelt kein Fenster. */
const GROESSTE_TIEFE = 12;

const istObjekt = (wert: unknown): wert is Record<string, unknown> => typeof wert === 'object' && wert !== null && !Array.isArray(wert);
const istTyp = (typ: unknown): typ is Bausteintyp => typeof typ === 'string' && Object.hasOwn(BAUSTEINTYPEN, typ);

/**
 * Ob ein Typ an dieser Stelle stehen darf; sonst der Grund. `eltern` ist der Typ darüber, `null` für eine Wurzel.
 */
export function passtUnter(eltern: Bausteintyp | null, kind: Bausteintyp): string | null {
  const ort: readonly string[] | undefined = (BAUSTEINTYPEN[kind] as Typ).ort;
  if (eltern === null) {
    return ort?.includes(WURZEL) ? null : `steht nicht oben im Blatt; dort stehen nur schritt (Blatt Screens), stufe und region (Blatt Architektur)`;
  }
  const erlaubt = (BAUSTEINTYPEN[eltern] as Typ).kinder;
  if (!erlaubt) return `hängt unter ${eltern}, das keine kinder hat`;
  if (erlaubt !== 'frei') return erlaubt.includes(kind) ? null : `hängt unter ${eltern}; dort stehen nur: ${erlaubt.join(', ')}`;
  if (!ort) return null;
  if (ort.includes(eltern)) return null;
  const wo = ort.map((o) => (o === WURZEL ? 'oben im Blatt' : `unter ${o}`)).join(' oder ');
  return `hängt unter ${eltern}; ${kind} steht nur ${wo}`;
}

/**
 * Was an einem Baustein samt allem darunter nicht stimmt, in Worten für Claude. `eltern` ist der Typ, unter dem er
 * hängen soll (`null`: Wurzel, `undefined`: wird nicht geprüft, etwa bei einem geänderten Baustein). Mit
 * `kinderBleiben` darf `kinder` bei ihm selbst fehlen: Ein geänderter Baustein behält dann seine bisherigen.
 */
export function bausteinProbleme(eingabe: unknown, eltern: Bausteintyp | null | undefined, { kinderBleiben = false, tiefe = 0 } = {}): string[] {
  if (!istObjekt(eingabe)) return ['Ein Baustein ist ein Objekt mit typ'];
  const { typ, id } = eingabe;
  const name = `Baustein ${typeof id === 'string' ? id : '(ohne id)'} (${typeof typ === 'string' ? typ : 'ohne typ'})`;
  if (!istTyp(typ)) return [`${name}: unbekannter typ. Bekannt: ${Object.keys(BAUSTEINTYPEN).join(', ')}`];
  const art: Typ = BAUSTEINTYPEN[typ];
  const probleme: string[] = [];
  const melden = (text: string) => probleme.push(`${name}: ${text}`);

  if (id !== undefined && (typeof id !== 'string' || !KENNUNG.test(id))) melden('id besteht nur aus Buchstaben, Ziffern und . _ - / ~');
  if (eingabe.entscheidung !== undefined && (typeof eingabe.entscheidung !== 'string' || !eingabe.entscheidung)) {
    melden('entscheidung ist die ID einer Entscheidung');
  }
  if (eingabe.bestand !== undefined && eingabe.bestand !== true) melden('bestand ist true oder fehlt');
  if (eingabe.bestand && eingabe.entscheidung) melden('entweder bestand oder entscheidung, nicht beides');
  if (eltern !== undefined) {
    const grund = passtUnter(eltern, typ);
    if (grund) melden(grund);
  }

  const erlaubt = felderVon(typ);
  for (const [feld, wert] of Object.entries(eingabe)) {
    if (GEMEINSAME_FELDER.includes(feld) || wert === undefined) continue;
    if (POSITIONSFELDER.has(feld)) melden(`„${feld}“ gibt es nicht: Bausteine haben keine Positionen und Maße, die Seite ordnet an`);
    else if (!erlaubt.includes(feld)) melden(`kennt das Feld „${feld}“ nicht. Seine Felder: ${erlaubt.join(', ') || 'keine'}`);
    else {
      const { schema, erwartet } = FELDER[feld as Feld];
      const passt = feld === 'text' && art.satzteile ? z.union([kurz, z.array(satzteil).min(1)]).safeParse(wert).success : schema.safeParse(wert).success;
      if (!passt) melden(`„${feld}“ erwartet ${feld === 'text' && art.satzteile ? 'einen Text oder eine Liste aus Texten und Satzteilen { text, entscheidung }' : erwartet}`);
    }
  }
  for (const feld of art.pflicht ?? []) if (eingabe[feld] === undefined) melden(`braucht „${feld}“`);
  if (typ === 'feld' && eingabe.wert === undefined && eingabe.platzhalter === undefined) melden('braucht „wert“ oder „platzhalter“');
  if (typ === 'szene' && eingabe.motiv !== undefined && eingabe.figur !== undefined) melden('entweder „motiv“ oder „figur“, nicht beides');
  if (typ === 'leerzustand' && eingabe.symbol !== undefined && eingabe.figur !== undefined) melden('entweder „symbol“ oder „figur“, nicht beides');
  // Die freie Grafik (ADR 0006): nur geprüfte Formen und Attribute; der Grund einer Ablehnung steht in der Meldung.
  if (typ === 'grafik' && typeof eingabe.zeichnung === 'string') {
    const { grund } = grafikLesen(eingabe.zeichnung);
    if (grund) melden(`„zeichnung“: ${grund}`);
  }
  if (typ === 'button' && eingabe.text === undefined && eingabe.symbol === undefined) melden('braucht „text“ oder „symbol“');
  if (Array.isArray(eingabe.werte) && eingabe.aktiv !== undefined && !eingabe.werte.includes(eingabe.aktiv)) {
    melden('„aktiv“ ist keiner seiner werte');
  }
  if (Array.isArray(eingabe.orte) && eingabe.aktiv !== undefined && !eingabe.orte.includes(eingabe.aktiv)) melden('„aktiv“ ist keiner seiner orte');
  if (typ === 'auswahl' && Array.isArray(eingabe.werte) && !eingabe.werte.includes(eingabe.wert)) melden('„wert“ ist keiner seiner werte');
  if (typ === 'diagramm' && Array.isArray(eingabe.zahlen)) {
    const anzahl = eingabe.zahlen.length;
    if (Array.isArray(eingabe.beschriftungen) && eingabe.beschriftungen.length !== anzahl) melden(`braucht ${anzahl} beschriftungen, wie zahlen`);
    if (eingabe.form === 'kreis' && anzahl > 6) melden('zeigt als kreis höchstens sechs zahlen');
    if (eingabe.form === 'kreis' && !eingabe.zahlen.some((zahl) => typeof zahl === 'number' && zahl > 0)) melden('braucht als kreis eine Zahl über 0');
  }
  if (typeof eingabe.monat === 'string' && FELDER.monat.schema.safeParse(eingabe.monat).success) {
    const tage = tageIm(eingabe.monat);
    const zuSpaet = (tag: unknown) => typeof tag === 'number' && tag > tage;
    if (zuSpaet(eingabe.tag)) melden(`„tag“ ${String(eingabe.tag)} gibt es im Monat ${eingabe.monat} nicht`);
    for (const kind of Array.isArray(eingabe.kinder) ? eingabe.kinder : []) {
      if (istObjekt(kind) && zuSpaet(kind.tag)) melden(`der Termin am ${String(kind.tag)}. liegt nicht im Monat ${eingabe.monat}`);
    }
  }
  if (typ === 'tabelle' && Array.isArray(eingabe.kopf) && Array.isArray(eingabe.zeilen)) {
    const spalten = eingabe.kopf.length;
    if (eingabe.zeilen.some((zeile) => Array.isArray(zeile) && zeile.length !== spalten)) melden(`jede Zeile braucht ${spalten} Einträge, wie kopf`);
  }

  const { kinder } = eingabe;
  if (kinder !== undefined && !art.kinder) melden('hat keine kinder');
  else if (kinder !== undefined && !Array.isArray(kinder)) melden('kinder ist eine Liste von Bausteinen');
  else if (art.kinderNoetig && !(kinderBleiben && kinder === undefined) && (!Array.isArray(kinder) || !kinder.length)) melden('braucht kinder');
  else if (Array.isArray(kinder)) {
    if (typ === 'teilung' && kinder.length !== 2) melden('braucht genau zwei kinder: Hauptfläche und Seitenleiste');
    if (tiefe >= GROESSTE_TIEFE) melden('ist zu tief verschachtelt');
    else for (const kind of kinder) probleme.push(...bausteinProbleme(kind, typ, { tiefe: tiefe + 1 }));
  }
  return probleme;
}

const bausteinEingabe = z.looseObject({
  typ: z.string().describe('Bausteintyp, etwa schritt, fenster, feld; alle Typen und ihre Felder nennt der Skill unter „Bausteine“'),
});

/**
 * Die Bäume eines Entwurfs, geprüft gegen das Vokabular. Das Werkzeug-Schema nennt nur die grobe Form; die Felder je Typ
 * stehen im Skill, damit sie nicht in jeder Sitzung im Kontext liegen.
 */
export const wurzelbausteine = z.array(bausteinEingabe).transform((eingabe, ctx): Baustein[] => {
  const probleme = eingabe.flatMap((b) => bausteinProbleme(b, null));
  for (const message of probleme) ctx.issues.push({ code: 'custom', message, input: eingabe });
  return probleme.length ? z.NEVER : mitKennungen(eingabe as BausteinEingabe[]);
});
