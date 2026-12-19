// @ts-check
import { t } from './sprache.js';
// Leitlinien des Storyboards: Von jedem Teil, das eine Entscheidung geformt hat, führt eine Linie zu dieser Entscheidung
// am Rand (Kennung und Kurzname). Alles wird erst nach dem Layout aus den echten Rechtecken berechnet: Jede Notiz rückt
// auf die Höhe ihres Teils, die Linie verlässt das Teil auf einer freien Höhe und streicht keinen Text durch. Ist auf
// der Höhe des Teils kein Weg frei, weicht sie knapp darüber oder darunter aus, zuletzt über den Rahmen des Fensters.
// Ein Satzteil wird unterstrichen. Dieselbe Entscheidung an benachbarten Teilen steht nur einmal am Rand. Zieht sich
// ein Teil gerade in Tusche nach, liegt sein Umriss als Linie mit in derselben Zeichnung.
import { pfad, svg } from './svg.js';

/** So nah kommt eine Linie fremdem Text höchstens. */
const LUFT = 4;
const MARKIERT = '[data-entscheidung], [data-bestand]';
const DURCHSICHTIG = /rgba\(0, 0, 0, 0\)|transparent/;

/** @typedef {{ left: number, right: number, top: number, bottom: number }} Rechteck */
/** @typedef {{ x: number, y: number, von?: number, unter?: [number, number, number], kante: number }} Weg in Bildschirmkoordinaten */
/** @typedef {{ ziel: HTMLElement, weg: Weg, schluessel: string }} Eintrag */

/** @param {Element} el */
const randSichtbar = (el) => {
  const stil = getComputedStyle(el);
  return parseFloat(stil.borderRightWidth) > 0 && !DURCHSICHTIG.test(stil.borderRightColor);
};
/** Das Rechteck des Textes in einem Element, ohne den leeren Rest seiner Zeile. @param {Element} el */
const textRechteck = (el) => {
  const bereich = document.createRange();
  bereich.selectNodeContents(el);
  return bereich.getBoundingClientRect();
};
/** Was ein Stück an Platz belegt: mit Rand oder Grund sein ganzes Rechteck, sonst nur sein Text. @param {Element} el */
const flaeche = (el) => (randSichtbar(el) || !DURCHSICHTIG.test(getComputedStyle(el).backgroundColor) ? el.getBoundingClientRect() : textRechteck(el));

/**
 * Die Teile im Bild, die eine Notiz am Rand bekommen: jedes mit eigener Entscheidung oder Bestand, außer es steckt in
 * einem gleich dargestellten Teil derselben Entscheidung (bzw. Bestand in Bestand) oder fällt mit der Vorschau gerade weg.
 * @param {HTMLElement} bild @returns {HTMLElement[]}
 */
function zieleIn(bild) {
  return /** @type {HTMLElement[]} */ (
    [...bild.querySelectorAll(MARKIERT)].filter((el) => {
      if (!(el instanceof HTMLElement) || !el.getClientRects().length || el.closest('[data-darstellung="faellt-weg"]')) return false;
      const darueber = el.parentElement?.closest(MARKIERT);
      if (!darueber || !bild.contains(darueber)) return true;
      const eigene = el.dataset.entscheidung;
      if (!eigene) return !darueber.hasAttribute('data-bestand');
      // Dieselbe Entscheidung, aber anders dargestellt (etwa neu in der Vorschau): Das Teil bekommt seine eigene Notiz.
      return darueber.getAttribute('data-entscheidung') !== eigene || darueber.getAttribute('data-darstellung') !== el.dataset.darstellung;
    })
  );
}

/**
 * Wo die Linie ein Teil verlässt.
 * @param {HTMLElement} ziel @param {Element} oben das Fenster (oder der Kasten), in dem es steckt
 * @param {number} rechts bis hierhin muss die Bahn frei sein
 * @param {{ el: Element, r: DOMRect }[]} stuecke alle Stücke des Bildes mit ihrem Platz
 * @param {Weg[]} belegt die schon vergebenen Wege
 * @returns {Weg}
 */
function wegVon(ziel, oben, rechts, stuecke, belegt) {
  const rahmen = oben.getBoundingClientRect();
  const satzteil = ziel.classList.contains('satzteil');
  /** @type {Rechteck} */
  let r = ziel.getBoundingClientRect();
  /** @type {[number, number, number] | undefined} */
  let unter;
  if (satzteil) {
    const zeile = /** @type {DOMRect} */ ([...ziel.getClientRects()].pop());
    const absatz = ziel.closest('[data-stueck]') ?? ziel;
    const ende = randSichtbar(absatz) ? absatz.getBoundingClientRect().right : textRechteck(absatz).right + 4;
    r = { left: zeile.left, right: Math.max(ende, zeile.right), top: zeile.top, bottom: zeile.bottom };
    unter = [zeile.left, zeile.right, zeile.bottom + 1.5];
  } else if (!ziel.classList.contains('k-button') && !randSichtbar(ziel)) {
    const text = textRechteck(ziel);
    if (text.width) r = text;
  }
  const fremd = stuecke.filter(({ el, r: platz }) => el !== ziel && !el.contains(ziel) && !ziel.contains(el) && platz.width > 0).map(({ r: platz }) => platz);
  /** Ob eine waagrechte Bahn auf Höhe y ab x0 nach rechts frei ist. @param {number} y @param {number} x0 */
  const bahnFrei = (y, x0) => !fremd.some((o) => o.top - LUFT < y && o.bottom + LUFT > y && o.right > x0 && o.left < rechts);
  /** @param {number} x @param {number} y0 @param {number} y1 */
  const senkrechtFrei = (x, y0, y1) => !fremd.some((o) => o.left - LUFT < x && o.right + LUFT > x && o.top < Math.max(y0, y1) && o.bottom > Math.min(y0, y1));
  const mitte = (r.top + r.bottom) / 2;

  /** @type {Omit<Weg, 'kante'> | undefined} */
  let weg;
  if (ziel === oben) {
    // Das Fenster selbst: an seiner rechten Kante, möglichst weit oben.
    for (let y = Math.min(r.top + 16, mitte); y < r.bottom - 2 && !weg; y += 6) if (bahnFrei(y, r.right)) weg = { x: r.right, y };
  } else {
    const start = r.right + (satzteil ? 0 : 4);
    const hoehen = [mitte];
    for (let d = 3; d < (r.bottom - r.top) / 2 - 2; d += 3) hoehen.push(mitte - d, mitte + d);
    const y = hoehen.find((h) => bahnFrei(h, start));
    if (y !== undefined) weg = { x: start, y };
    else {
      // Auf seiner Höhe ist kein Weg frei: knapp darüber oder darunter hinaus, auf der ersten freien Bahn.
      const stellen = satzteil ? [r.right] : [Math.max(r.left + 6, r.right - 8), r.right + 6, (r.left + r.right) / 2];
      /** @param {number} hoehe */
      const von = (hoehe) => (hoehe > mitte ? r.bottom : r.top);
      suche: for (let d = 6; d <= 120; d += 2) {
        for (const hoehe of [r.bottom + d, r.top - d]) {
          for (const x of stellen) {
            if (bahnFrei(hoehe, x - 1) && senkrechtFrei(x, von(hoehe), hoehe)) {
              weg = { x, y: hoehe, von: von(hoehe) };
              break suche;
            }
          }
        }
      }
    }
  }
  // Nirgends frei: über den Rahmen des Fensters hinweg; dort steht nie Text.
  weg ??= { x: Math.min(Math.max(r.right - 10, rahmen.left + 12), rahmen.right - 12), y: rahmen.top - 9, von: rahmen.top };
  while (belegt.some((o) => Math.abs(o.x - /** @type {Weg} */ (weg).x) < 8 && Math.abs(o.y - /** @type {Weg} */ (weg).y) < 5)) weg.y += 5;
  return { ...weg, ...(unter && { unter }), kante: rahmen.right };
}

/**
 * Setzt die Notizen eines Schritts (oder einer Stufe) an den Rand und zeichnet ihre Leitlinien.
 * @param {HTMLElement} schritt der Schritt, über dem die Linien liegen
 * @param {HTMLElement} bild seine Fenster @param {HTMLElement} notizen sein Rand
 * @param {(entscheidung: string) => string | null} name Kurzname einer Entscheidung
 * @returns {number} wie viele Linien es geworden sind
 */
export function leitlinienZeichnen(schritt, bild, notizen, name) {
  schritt.querySelector(':scope > svg.leitlinien')?.remove();
  notizen.replaceChildren();
  notizen.style.minHeight = '';
  const ziele = zieleIn(bild);
  const titel = schritt.dataset.entscheidung ? schritt.querySelector(':scope > .schritt-kopf .schritt-titel') : null;
  if (!ziele.length && !titel) return 0;

  const stuecke = [...bild.querySelectorAll('[data-stueck]')].filter((el) => !el.classList.contains('k-illustration')).map((el) => ({ el, r: flaeche(el) }));
  const rand = notizen.getBoundingClientRect();
  const rechts = bild.getBoundingClientRect().right;
  /** @type {Eintrag[]} */
  const eintraege = [];
  if (titel) {
    // Der Schritt selbst nennt eine Entscheidung: Ihre Linie beginnt am Ende seines Titels, dort steht kein anderer Text.
    const r = textRechteck(titel);
    const weg = { x: r.right + 6, y: (r.top + r.bottom) / 2, kante: r.right + 6 };
    eintraege.push({ ziel: schritt, weg, schluessel: `${schritt.dataset.entscheidung}|${schritt.dataset.darstellung ?? ''}` });
  }
  for (const ziel of ziele) {
    let oben = /** @type {Element} */ (ziel);
    while (oben.parentElement && oben.parentElement !== bild) oben = oben.parentElement;
    const weg = wegVon(ziel, oben, rechts, stuecke, eintraege.map((x) => x.weg));
    eintraege.push({ ziel, weg, schluessel: `${ziel.dataset.entscheidung ?? ''}|${ziel.dataset.darstellung ?? ''}` });
  }
  eintraege.sort((a, b) => a.weg.y - b.weg.y);

  // Benachbarte Teile derselben Entscheidung teilen sich eine Notiz; so kreuzen sich keine Linien.
  /** @type {{ notiz: HTMLElement, eintraege: Eintrag[] }[]} */
  const gruppen = [];
  let unterkante = 0;
  for (const eintrag of eintraege) {
    const letzte = gruppen.at(-1);
    if (letzte && letzte.eintraege[0]?.schluessel === eintrag.schluessel) {
      letzte.eintraege.push(eintrag);
      continue;
    }
    const { entscheidung, darstellung = 'entwurf' } = eintrag.ziel.dataset;
    const notiz = document.createElement('div');
    notiz.className = ['entwurf', 'gewaehlt', 'vorschau'].includes(darstellung) ? 'notiz bleistift' : 'notiz';
    notiz.dataset.darstellung = darstellung;
    notiz.setAttribute('data-stueck', '');
    if (entscheidung) notiz.dataset.entscheidung = entscheidung;
    const kurz = entscheidung ? name(entscheidung) || t('Entwurf') : t('Bestand');
    for (const [text, klasse] of [[entscheidung, 'kennung'], [kurz, 'name']]) {
      if (!text) continue;
      const zeile = document.createElement('span');
      zeile.className = `t ${klasse}`;
      zeile.textContent = text;
      notiz.append(zeile);
    }
    notizen.append(notiz);
    const oben = Math.max(unterkante, eintrag.weg.y - rand.top - 8);
    notiz.style.top = `${oben}px`;
    unterkante = oben + notiz.offsetHeight + 12;
    gruppen.push({ notiz, eintraege: [eintrag] });
  }
  // Auf schmalen Blättern fließen die Notizen direkt unter dem Bild, ohne Linien quer über den Text.
  if (getComputedStyle(notizen).display === 'flex') return 0;
  notizen.style.minHeight = `${unterkante}px`;

  // Die Zeichnung liegt über dem Schritt; ihre Koordinaten zählen ab seiner linken oberen Ecke.
  const ursprung = schritt.getBoundingClientRect();
  const zeichnung = svg('svg', { class: 'leitlinien', 'aria-hidden': 'true' });
  let linien = 0;
  for (const { notiz, eintraege: teile } of gruppen) {
    const platz = notiz.getBoundingClientRect();
    const [nx, ny] = [platz.left - ursprung.left - 6, platz.top - ursprung.top + 8];
    const { darstellung = 'entwurf', entscheidung = null } = notiz.dataset;
    /** @type {number | undefined} Die Höhe, auf der die erste Linie der Gruppe das Bild verlässt. */
    let ersteHoehe;
    for (const { ziel, weg } of teile) {
      const [ax, ay] = [weg.x - ursprung.left, weg.y - ursprung.top];
      const knick = Math.max(ax + 1, Math.min(rechts - ursprung.left + 10, nx - 9));
      /** @type {[number, number][]} */
      const punkte = [];
      if (weg.von !== undefined) punkte.push([ax, weg.von - ursprung.top]);
      punkte.push([ax, ay], [knick, ay]);
      if (ersteHoehe === undefined) {
        ersteHoehe = ay;
        if (Math.abs(ny - ay) > 0.5) punkte.push([Math.max(knick + 1, nx - 8), ny]);
        punkte.push([nx, ny]);
      } else punkte.push([knick, ersteHoehe]); // weitere Teile derselben Entscheidung münden in die erste Linie
      // Im Fenster liegt die Linie auf einem hellen Hof, damit sie sich von Rahmen und Flächen abhebt.
      const kante = weg.kante - ursprung.left;
      const innen = punkte.filter(([x]) => x < kante);
      if (innen.length) zeichnung.append(svg('path', { class: 'hof', d: pfad([...innen, [kante, /** @type {[number, number]} */ (innen.at(-1))[1]]]) }));
      const verzoegerung = ziel.classList.contains('nachziehen') ? ziel.style.getPropertyValue('--verzoegerung') : null;
      const merkmale = { 'data-darstellung': darstellung, 'data-entscheidung': entscheidung, 'data-ziel': ziel.dataset.baustein ?? null };
      if (weg.unter) {
        const [x0, x1, y] = weg.unter;
        zeichnung.append(svg('path', { class: 'leitlinie unterstrich', ...merkmale, d: pfad([[x0 - ursprung.left, y - ursprung.top], [x1 - ursprung.left, y - ursprung.top]]) }));
      }
      const linie = svg('path', { class: verzoegerung === null ? 'leitlinie' : 'leitlinie nachziehen', ...merkmale, d: pfad(punkte), pathLength: verzoegerung === null ? null : 1 });
      if (verzoegerung !== null) linie.style.setProperty('--verzoegerung', verzoegerung);
      const [px, py] = /** @type {[number, number]} */ (punkte[0]);
      zeichnung.append(linie, svg('circle', { ...merkmale, cx: px, cy: py, r: 2.5 }));
      linien++;
    }
  }
  // Nachziehen: Über jedem Teil, das gerade in Tusche wechselt, baut sich sein Umriss als Linie auf.
  for (const el of bild.querySelectorAll('.nachziehen')) {
    if (!(el instanceof HTMLElement)) continue;
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    const umriss = svg('rect', {
      class: 'nachzug',
      x: r.left - ursprung.left,
      y: r.top - ursprung.top,
      width: r.width,
      height: r.height,
      rx: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 4, r.height / 2),
      fill: 'none',
      pathLength: 1,
    });
    umriss.style.setProperty('--verzoegerung', el.style.getPropertyValue('--verzoegerung'));
    zeichnung.append(umriss);
  }
  schritt.append(zeichnung);
  return linien;
}
