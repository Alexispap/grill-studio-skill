// @ts-check
// Die Produktskizze als Baum aus Bausteinen ohne Positionen (ADR 0004): Jede Wurzel ist ein Schritt des Storyboards
// (Blatt Screens) oder eine Stufe bzw. Region der Zeitleiste (Blatt Architektur); darunter hängen Fenster, Listen,
// Felder usw. als `kinder`. Diese Helfer gehen durch den Baum, ohne ihn zu verändern; Seite und Studio-Server teilen sie.

/** @typedef {import('../src/bausteine.js').Baustein} Baustein */
/** @typedef {import('../src/bausteine.js').BausteinEingabe} BausteinEingabe */
/** @typedef {import('../src/bausteine.js').Textteil} Textteil */
/** @typedef {import('../src/bausteine.js').Platz} Platz */
/** @typedef {import('../src/rundendaten.js').Blatt} Blatt */

/** Der Typ der Wurzel bestimmt das Blatt. @type {Record<string, Blatt>} */
export const BLATT_DER_WURZEL = { schritt: 'screens', stufe: 'architektur', region: 'architektur' };

/**
 * Ob Bausteine in der Baumform vorliegen. Ein gespeicherter Stand aus einer älteren Fassung trägt stattdessen eine
 * flache Liste mit Koordinaten (`geometrie`); die zeichnet die Seite nicht mehr.
 * @param {unknown} bausteine
 */
export function istBaumform(bausteine) {
  return (
    Array.isArray(bausteine) &&
    bausteine.every((b) => typeof b === 'object' && b !== null && !('geometrie' in b) && typeof b.typ === 'string' && b.typ in BLATT_DER_WURZEL)
  );
}

/** Das Blatt, auf dem eine Wurzel steht. @param {{ typ: string }} wurzel @returns {Blatt | undefined} */
export const blattVon = (wurzel) => BLATT_DER_WURZEL[wurzel.typ];

/**
 * Alle Bausteine eines Baums, Eltern vor Kindern, je mit ihrer Wurzel und ihrem Elternteil.
 * @param {Baustein[]} bausteine
 * @param {Baustein | null} [eltern] @param {Baustein} [wurzel]
 * @returns {Generator<{ baustein: Baustein, eltern: Baustein | null, wurzel: Baustein }>}
 */
export function* alle(bausteine, eltern = null, wurzel) {
  for (const baustein of bausteine) {
    yield { baustein, eltern, wurzel: wurzel ?? baustein };
    if (baustein.kinder) yield* alle(baustein.kinder, baustein, wurzel ?? baustein);
  }
}

/** Der Baustein mit dieser Kennung, wo auch immer er im Baum hängt. @param {Baustein[]} bausteine @param {string} id */
export function finden(bausteine, id) {
  for (const { baustein } of alle(bausteine)) if (baustein.id === id) return baustein;
  return undefined;
}

/** Die Teile eines Textes als Liste. @param {string | Textteil[] | undefined} text @returns {Textteil[]} */
export const textteile = (text) => (text === undefined ? [] : typeof text === 'string' ? [text] : text);

/**
 * Die Entscheidungen, die ein Baustein selbst nennt: seine eigene und die der Satzteile in seinem Text.
 * @param {Baustein} b @returns {string[]}
 */
export function entscheidungenAn(b) {
  const ids = b.entscheidung ? [b.entscheidung] : [];
  for (const teil of textteile(b.text)) if (typeof teil !== 'string' && teil.entscheidung) ids.push(teil.entscheidung);
  return ids;
}

/**
 * Derselbe Baum ohne die Bausteine, auf die `raus` zutrifft, samt allem, was unter ihnen hängt. Satzteile, auf die
 * `rausTeil` zutrifft, fallen aus ihrem Text; bleibt davon nichts, fällt der Baustein weg.
 * @param {Baustein[]} bausteine
 * @param {(b: Baustein) => boolean} raus
 * @param {(teil: Exclude<Textteil, string>) => boolean} [rausTeil]
 * @returns {Baustein[]}
 */
export function ohne(bausteine, raus, rausTeil) {
  /** @type {Baustein[]} */
  const ergebnis = [];
  for (const b of bausteine) {
    if (raus(b)) continue;
    let neu = b;
    if (b.kinder) {
      const kinder = ohne(b.kinder, raus, rausTeil);
      if (kinder.length !== b.kinder.length || kinder.some((k, i) => k !== b.kinder?.[i])) neu = { ...neu, kinder };
    }
    if (rausTeil && Array.isArray(b.text)) {
      const text = b.text.filter((teil) => typeof teil === 'string' || !rausTeil(teil));
      if (!text.length) continue; // bestand nur aus solchen Satzteilen: Der ganze Text fällt weg
      if (text.length !== b.text.length) neu = { ...neu, text };
    }
    ergebnis.push(neu);
  }
  return ergebnis;
}

/**
 * Derselbe Baum, in dem der Baustein mit dieser Kennung durch `neu(alt)` ersetzt ist.
 * @param {Baustein[]} bausteine @param {string} id @param {(alt: Baustein) => Baustein} neu
 * @returns {Baustein[]}
 */
export function ersetzt(bausteine, id, neu) {
  let geaendert = false;
  const ergebnis = bausteine.map((b) => {
    if (b.id === id) {
      geaendert = true;
      return neu(b);
    }
    if (!b.kinder) return b;
    const kinder = ersetzt(b.kinder, id, neu);
    if (kinder === b.kinder) return b;
    geaendert = true;
    return { ...b, kinder };
  });
  return geaendert ? ergebnis : bausteine;
}

/**
 * Trennt einen neuen Baustein einer Änderung von seinem Platz im Baum (`in`, `vor`, `nach`); was davon fehlt, fehlt
 * auch im Platz.
 * @template {{ in?: string, vor?: string, nach?: string }} B
 * @param {B} eintrag @returns {{ baustein: Omit<B, 'in' | 'vor' | 'nach'>, platz: Platz }}
 */
export function ohnePlatz({ in: eltern, vor, nach, ...baustein }) {
  return { baustein, platz: { ...(eltern !== undefined && { in: eltern }), ...(vor !== undefined && { vor }), ...(nach !== undefined && { nach }) } };
}

/**
 * Derselbe Baum mit einem neuen Baustein an seinem Platz: unter `in` (ohne: als Wurzel), vor `vor` oder nach `nach`,
 * sonst am Ende. Fehlt das Elternteil, bleibt der Baum, wie er ist.
 * @param {Baustein[]} bausteine @param {Baustein} neu @param {Platz} platz
 * @returns {Baustein[]}
 */
export function eingefuegt(bausteine, neu, platz) {
  /** @param {Baustein[]} geschwister */
  const hinein = (geschwister) => {
    const beiVor = platz.vor === undefined ? -1 : geschwister.findIndex((b) => b.id === platz.vor);
    const beiNach = platz.nach === undefined ? -1 : geschwister.findIndex((b) => b.id === platz.nach);
    const stelle = beiVor >= 0 ? beiVor : beiNach >= 0 ? beiNach + 1 : geschwister.length;
    return [...geschwister.slice(0, stelle), neu, ...geschwister.slice(stelle)];
  };
  if (platz.in === undefined) return hinein(bausteine);
  return ersetzt(bausteine, platz.in, (eltern) => ({ ...eltern, kinder: hinein(eltern.kinder ?? []) }));
}

/**
 * Derselbe Baum, in dem jeder Baustein und jeder Satzteil mit Entscheidung eine Kennung hat. Wer keine nennt, bekommt
 * eine aus seinem Platz: die des Elternteils, dann Typ und laufende Nummer unter den Geschwistern desselben Typs (eine
 * Wurzel: „~“, Typ und Nummer). Ein Baum, der schon solche Kennungen trägt, bleibt, wie er ist.
 * @param {BausteinEingabe[]} bausteine @param {string} [eltern] Kennung des Elternteils; ohne: Wurzeln
 * @returns {Baustein[]}
 */
export function mitKennungen(bausteine, eltern) {
  const vergeben = new Set(bausteine.map((b) => b.id));
  /** @type {Map<string, number>} */
  const zaehler = new Map();
  /** @param {string} typ */
  const naechste = (typ) => {
    for (;;) {
      const n = (zaehler.get(typ) ?? 0) + 1;
      zaehler.set(typ, n);
      const id = eltern === undefined ? `~${typ}${n}` : `${eltern}/${typ}${n}`;
      if (!vergeben.has(id)) return id;
    }
  };
  return bausteine.map((b) => {
    const id = b.id ?? naechste(b.typ);
    /** @type {Record<string, unknown>} */
    const neu = { ...b, id };
    if (Array.isArray(b.text)) {
      const genannt = new Set(b.text.map((t) => (typeof t === 'string' ? undefined : t.id)));
      let teil = 0;
      neu.text = b.text.map((t) => {
        if (typeof t === 'string' || t.id !== undefined) return t;
        let teilId;
        do teilId = `${id}/teil${++teil}`;
        while (genannt.has(teilId));
        return { ...t, id: teilId };
      });
    }
    if (b.kinder) neu.kinder = mitKennungen(b.kinder, id);
    return /** @type {Baustein} */ (neu);
  });
}
