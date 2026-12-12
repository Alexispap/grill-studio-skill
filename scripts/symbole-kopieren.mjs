// Holt die Symbole der Seite aus dem Paket lucide-static (ISC) nach seite/symbole/: eine Auswahl von Lucide unter
// deutschen Namen, je Symbol ein Pfad auf 24 × 24. Schreibt daten.js (die Pfade, nur für die Seite), namen.js (die Namen
// nach Gruppen, auch für Schema und Skill), legt die Lizenz bei und führt die Liste der Namen im Skill nach
// (skills/grill-studio/bausteine.md, Abschnitt „Symbole“). Die Seite lädt zur Laufzeit nichts von außen.
// Aufruf: npm run symbole
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const wurzel = fileURLToPath(new URL('..', import.meta.url));
const paket = `${wurzel}node_modules/lucide-static/`;
const ziel = `${wurzel}seite/symbole/`;

/**
 * Deutscher Name → Name bei Lucide, nach Gruppen. Die Reihenfolge ist die der Übersicht im Skill. Die Gruppe „Grundstock“
 * sind die 56 Namen, die es schon vor der Bibliothek gab: Sie bleiben für immer gültig.
 */
const GRUPPEN = {
  Grundstock: {
    link: 'link', hochladen: 'upload', herunterladen: 'download', chat: 'message-square', video: 'video', schloss: 'lock',
    schluessel: 'key-round', stern: 'star', kasten: 'square', haken: 'check', kreuz: 'x', plus: 'plus', minus: 'minus',
    mehr: 'ellipsis', auge: 'eye', welt: 'globe', pinsel: 'brush', stift: 'pencil', neu: 'refresh-cw', bild: 'image',
    datei: 'file', ordner: 'folder', liste: 'list', uhr: 'clock', kalender: 'calendar', zusammen: 'merge', trennen: 'split',
    text: 'type', zurueck: 'chevron-left', weiter: 'chevron-right', pause: 'pause', abspielen: 'play', mikrofon: 'mic',
    stumm: 'volume-x', bot: 'bot', ebenen: 'layers', datenbank: 'database', server: 'server', wolke: 'cloud', code: 'code',
    person: 'user', personen: 'users', haus: 'house', suche: 'search', filter: 'funnel', zahnrad: 'settings', glocke: 'bell',
    mail: 'mail', teilen: 'share-2', papierkorb: 'trash', warnung: 'triangle-exclamation-point', info: 'info', euro: 'euro',
    zahlung: 'credit-card', handy: 'smartphone', blitz: 'zap',
  },
  Richtung: {
    auf: 'chevron-up', ab: 'chevron-down', aufab: 'chevrons-up-down', pfeillinks: 'arrow-left', pfeilrechts: 'arrow-right',
    pfeilhoch: 'arrow-up', pfeilrunter: 'arrow-down', extern: 'external-link', rueckgaengig: 'undo-2', wiederholen: 'redo-2',
    tauschen: 'arrow-left-right', sortieren: 'arrow-up-down', anmelden: 'log-in', abmelden: 'log-out',
    vergroessern: 'maximize-2', verkleinern: 'minimize-2', verschieben: 'move', drehen: 'rotate-cw', trendauf: 'trending-up',
    trendab: 'trending-down', kompass: 'compass', richtung: 'navigation',
  },
  Aktionen: {
    kopieren: 'copy', zwischenablage: 'clipboard', speichern: 'save', drucken: 'printer', senden: 'send',
    bearbeiten: 'square-pen', radierer: 'eraser', anheften: 'pin', lesezeichen: 'bookmark', herz: 'heart', daumen: 'thumbs-up',
    daumenrunter: 'thumbs-down', flagge: 'flag', etikett: 'tag', etiketten: 'tags', anhang: 'paperclip', schere: 'scissors',
    hineinzoomen: 'zoom-in', herauszoomen: 'zoom-out', scannen: 'scan-line', qrcode: 'qr-code', strichcode: 'barcode',
    ausschalten: 'power', sperren: 'ban', zauberstab: 'wand-sparkles', funkeln: 'sparkles', werkzeug: 'wrench',
    hammer: 'hammer', archiv: 'archive', posteingang: 'inbox', aufgabe: 'clipboard-check', checkliste: 'clipboard-list',
    stempel: 'stamp',
  },
  Zustand: {
    hakenkreis: 'circle-check', kreuzkreis: 'circle-x', pluskreis: 'circle-plus', achtung: 'circle-exclamation-point',
    hilfe: 'circle-question-mark', doppelhaken: 'check-check', angehakt: 'square-check', kreis: 'circle',
    ladekreis: 'loader-circle', abzeichen: 'badge-check', alarm: 'siren', schild: 'shield', schildhaken: 'shield-check',
    schlossoffen: 'lock-open', augezu: 'eye-off', fingerabdruck: 'fingerprint-pattern', unendlich: 'infinity',
  },
  Oberfläche: {
    menue: 'menu', mehrhoch: 'ellipsis-vertical', ziehen: 'grip-vertical', raster: 'layout-grid', spalten: 'columns-2',
    tabelle: 'table', kanban: 'square-kanban', seitenleiste: 'panel-left', regler: 'sliders-horizontal',
    schalter: 'toggle-left', vollbild: 'expand', fenster: 'app-window', aufteilung: 'panels-top-left', komponente: 'component',
    ablauf: 'workflow', gliederung: 'list-tree', formen: 'shapes', rahmen: 'frame', befehl: 'command', tastatur: 'keyboard',
  },
  Technik: {
    terminal: 'terminal', kaefer: 'bug', zweig: 'git-branch', gabelung: 'git-fork', paket: 'package', kiste: 'box',
    prozessor: 'cpu', festplatte: 'hard-drive', netzwerk: 'network', wlan: 'wifi', bluetooth: 'bluetooth', signal: 'signal',
    funk: 'radio', rss: 'rss', webhook: 'webhook', klammern: 'braces', variable: 'variable', raute: 'hash', binaer: 'binary',
    stecker: 'plug', puzzle: 'puzzle', cookie: 'cookie', laptop: 'laptop', bildschirm: 'monitor', tablet: 'tablet',
    armbanduhr: 'watch', maus: 'mouse', batterie: 'battery-medium', fernseher: 'tv',
  },
  Medien: {
    kamera: 'camera', galerie: 'images', musik: 'eighth-notes', film: 'film', lautstaerke: 'volume-2', vorspringen: 'skip-forward',
    zurueckspringen: 'skip-back', stopp: 'circle-stop', wiederholung: 'repeat', zufall: 'shuffle', untertitel: 'captions',
    podcast: 'mic-audio-lines', kopfhoerer: 'headphones', lautsprecher: 'speaker', videoaus: 'video-off', mikrofonaus: 'mic-off',
    bildschirmteilen: 'screen-share', tonspur: 'audio-lines',
  },
  Gespräch: {
    telefon: 'phone', anruf: 'phone-call', nachricht: 'message-circle', unterhaltung: 'messages-square', at: 'at-sign',
    megafon: 'megaphone', sprache: 'languages', laecheln: 'face-slightly-smiling', traurig: 'face-slightly-frowning', feier: 'party-popper', geschenk: 'gift',
    hand: 'hand', handschlag: 'handshake',
  },
  Menschen: {
    personplus: 'user-plus', personhaken: 'user-check', personminus: 'user-minus', profil: 'circle-user', ausweis: 'id-card',
    kontakte: 'contact', barrierefrei: 'accessibility', gehirn: 'brain', krone: 'crown', medaille: 'award', pokal: 'trophy',
    ziel: 'target', rakete: 'rocket', gluehbirne: 'lightbulb', flamme: 'flame',
  },
  Dokumente: {
    dateitext: 'file-text', dateibild: 'file-image', dateicode: 'file-code', tabellenblatt: 'file-spreadsheet',
    dateien: 'files', ordneroffen: 'folder-open', notiz: 'sticky-note', notizbuch: 'notebook', buch: 'book-open',
    bibliothek: 'library', zeitung: 'newspaper', zitat: 'quote', fett: 'letter-b', kursiv: 'italic', unterstrichen: 'underline',
    durchgestrichen: 'strikethrough', ueberschrift: 'heading-1', nummeriert: 'list-ordered', aufgaben: 'list-checks',
    absatz: 'pilcrow', unterschrift: 'signature', rechtschreibung: 'spell-check', textmarker: 'highlighter',
    palette: 'palette', pipette: 'pipette', zuschneiden: 'crop', lineal: 'ruler', zeichenfeder: 'pen-tool',
    farbeimer: 'paint-bucket',
  },
  Zeit: {
    wecker: 'alarm-clock', stoppuhr: 'timer', sanduhr: 'hourglass', verlauf: 'rotate-ccw-clock', kalendertage: 'calendar-days',
    kalenderhaken: 'calendar-check', kalenderplus: 'calendar-plus',
  },
  Geld: {
    dollar: 'dollar-sign', muenzen: 'coins', geldschein: 'banknote', geldboerse: 'wallet', sparschwein: 'piggy-bank',
    quittung: 'receipt', warenkorb: 'shopping-cart', einkaufstasche: 'shopping-bag', geschaeft: 'store', prozent: 'percent',
    rabatt: 'badge-percent', taschenrechner: 'calculator', waage: 'scale', bank: 'landmark', aktentasche: 'briefcase',
    gebaeude: 'building', fabrik: 'factory', lieferwagen: 'truck', lager: 'warehouse', richterhammer: 'gavel',
  },
  Zahlen: {
    balkendiagramm: 'chart-column', liniendiagramm: 'chart-line', kreisdiagramm: 'chart-pie', flaechendiagramm: 'chart-area',
    puls: 'activity', tacho: 'gauge', summe: 'sigma', praesentation: 'presentation',
  },
  Orte: {
    ortsmarke: 'map-pin', landkarte: 'map', route: 'route', wegweiser: 'signpost', flugzeug: 'plane', zug: 'train-front',
    auto: 'car', bus: 'bus', fahrrad: 'bike', schiff: 'ship', anker: 'anchor', koffer: 'luggage', bett: 'bed', zelt: 'tent',
    berg: 'mountain', tankstelle: 'fuel', parkplatz: 'circle-letter-p', schule: 'school', krankenhaus: 'hospital', burg: 'castle',
    tuer: 'door-open',
  },
  Natur: {
    sonne: 'sun', mond: 'moon', regen: 'cloud-rain', schnee: 'snowflake', wind: 'wind', thermometer: 'thermometer',
    tropfen: 'droplet', blatt: 'leaf', blume: 'flower-2', spross: 'sprout', baum: 'tree-pine', pfote: 'paw-print', hund: 'dog',
    katze: 'cat', vogel: 'bird', fisch: 'fish', recycling: 'recycle', erde: 'earth',
  },
  Alltag: {
    kaffee: 'coffee', besteck: 'utensils', pizza: 'pizza', apfel: 'apple', kuchen: 'cake-slice', wein: 'wine', bier: 'beer',
    kochtopf: 'cooking-pot', eis: 'ice-cream-cone', sofa: 'sofa', lampe: 'lamp', badewanne: 'bath',
    waschmaschine: 'washing-machine', hemd: 'shirt', brille: 'glasses', regenschirm: 'umbrella', herzschlag: 'heart-pulse',
    pille: 'pill', spritze: 'syringe', stethoskop: 'stethoscope', pflaster: 'bandage', hantel: 'dumbbell',
    fussspuren: 'footprints', spiel: 'gamepad-2', wuerfel: 'dice-5', gitarre: 'guitar', theater: 'drama', eintrittskarte: 'ticket',
    abschluss: 'graduation-cap', mikroskop: 'microscope', kolben: 'flask-conical', atom: 'atom', teleskop: 'telescope',
  },
};

/** Symbole, die der Zeichen-Baukasten von sich aus zeichnet; blueprint.html bettet sie immer mit ein. */
const EIGENE = [
  'schloss', 'video', 'mehr', 'code', 'minus', 'plus', 'haken', 'hochladen', 'datei', 'bild', 'ebenen', 'weiter', 'pinsel',
  'zurueck', 'auf', 'ab', 'kalender', 'kreuz', 'info', 'hakenkreis', 'warnung', 'achtung', 'posteingang', 'trendauf', 'trendab',
  'fett', 'kursiv', 'unterstrichen', 'ueberschrift', 'liste', 'nummeriert', 'zitat', 'link', 'abspielen', 'pause', 'lautstaerke',
  'vollbild', 'musik', 'zurueckspringen', 'vorspringen',
];

const n = (/** @type {string | number | undefined} */ wert) => Number(wert ?? 0);
/** Kürzt eine Zahl auf Tausendstel, ohne überflüssige Nullen. */
const z = (/** @type {number} */ zahl) => String(Math.round(zahl * 1000) / 1000);

const ellipse = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ rx, /** @type {number} */ ry) =>
  `M${z(cx - rx)} ${z(cy)}a${z(rx)} ${z(ry)} 0 1 0 ${z(rx * 2)} 0a${z(rx)} ${z(ry)} 0 1 0 ${z(-rx * 2)} 0Z`;

/**
 * Jede Form eines Lucide-Symbols als Pfad: So ist ein Symbol genau ein `d`.
 * @type {Record<string, (a: Record<string, string>) => string>}
 */
const ALS_PFAD = {
  // Ein Pfad, der mit „m“ beginnt, meint seinen Anfang absolut; hinter anderen Formen wäre er es nicht mehr.
  path: (a) => (a.d ?? '').replace(/^m\s*(-?(?:\d+\.?\d*|\.\d+))[\s,]*(-?(?:\d+\.?\d*|\.\d+))[\s,]*(?=([-.\d])?)/, (_, /** @type {string} */ x, /** @type {string} */ y, /** @type {string | undefined} */ zahl) => `M${x} ${y}${zahl ? 'l' : ''}`),
  line: (a) => `M${z(n(a.x1))} ${z(n(a.y1))}L${z(n(a.x2))} ${z(n(a.y2))}`,
  polyline: (a) => `M${(a.points ?? '').trim().split(/[\s,]+/).join(' ')}`,
  polygon: (a) => `M${(a.points ?? '').trim().split(/[\s,]+/).join(' ')}Z`,
  circle: (a) => ellipse(n(a.cx), n(a.cy), n(a.r), n(a.r)),
  ellipse: (a) => ellipse(n(a.cx), n(a.cy), n(a.rx), n(a.ry)),
  rect(a) {
    const [x, y, b, h] = [n(a.x), n(a.y), n(a.width), n(a.height)];
    const rx = Math.min(n(a.rx ?? a.ry), b / 2);
    const ry = Math.min(n(a.ry ?? a.rx), h / 2);
    if (!rx || !ry) return `M${z(x)} ${z(y)}h${z(b)}v${z(h)}h${z(-b)}Z`;
    const bogen = (/** @type {number} */ dx, /** @type {number} */ dy) => `a${z(rx)} ${z(ry)} 0 0 1 ${z(dx)} ${z(dy)}`;
    return `M${z(x + rx)} ${z(y)}h${z(b - 2 * rx)}${bogen(rx, ry)}v${z(h - 2 * ry)}${bogen(-rx, ry)}h${z(2 * rx - b)}${bogen(-rx, -ry)}v${z(2 * ry - h)}${bogen(rx, -ry)}Z`;
  },
};

/** @type {Record<string, [string, Record<string, string>][]>} */
const knoten = JSON.parse(readFileSync(`${paket}icon-nodes.json`, 'utf8'));
const { version } = JSON.parse(readFileSync(`${paket}package.json`, 'utf8'));

/** @type {Record<string, string>} */
const daten = {};
/** @type {Record<string, string[]>} */
const gruppen = {};
const fehlend = [];
for (const [gruppe, symbole] of Object.entries(GRUPPEN)) {
  gruppen[gruppe] = Object.keys(symbole);
  for (const [name, lucide] of Object.entries(symbole)) {
    if (name in daten) throw new Error(`Der Name ${name} steht doppelt in der Auswahl`);
    if (!/^[a-z]+$/.test(name)) throw new Error(`Der Name ${name} besteht nicht nur aus Kleinbuchstaben`);
    const formen = knoten[lucide];
    if (!formen) {
      fehlend.push(`${name} → ${lucide}`);
      continue;
    }
    daten[name] = formen
      .map(([tag, attribute]) => {
        const alsPfad = ALS_PFAD[tag];
        if (!alsPfad) throw new Error(`${lucide}: Form ${tag} lässt sich nicht als Pfad schreiben`);
        return alsPfad(attribute);
      })
      .join('');
  }
}
if (fehlend.length) throw new Error(`lucide-static@${version} kennt nicht: ${fehlend.join(', ')}`);
for (const name of EIGENE) if (!(name in daten)) throw new Error(`Das eigene Symbol ${name} fehlt in der Auswahl`);

mkdirSync(ziel, { recursive: true });
copyFileSync(`${paket}LICENSE`, `${ziel}LIZENZ-lucide.txt`);
const kopf = `// Erzeugt von scripts/symbole-kopieren.mjs aus lucide-static@${version} (ISC). Lizenz: LIZENZ-lucide.txt\n`;
// Ein Objekt in JSON-Form: Der Export liest es als Text und bettet nur die benutzten Symbole in blueprint.html ein.
writeFileSync(`${ziel}daten.js`, `${kopf}export const SYMBOLDATEN = ${JSON.stringify(daten, null, 0).replace(/","/g, '",\n"')};\n`);
writeFileSync(
  `${ziel}namen.js`,
  `${kopf}// @ts-check\n/** Die Namen der Symbole nach Gruppen, in der Reihenfolge der Übersicht im Skill. */\n` +
    `export const SYMBOLGRUPPEN = /** @type {Record<string, string[]>} */ (${JSON.stringify(gruppen, null, 2)});\n` +
    `/** Alle Namen, die das Feld \`symbol\` kennt. */\nexport const SYMBOLNAMEN = Object.values(SYMBOLGRUPPEN).flat();\n` +
    `/** Symbole, die der Zeichen-Baukasten von sich aus zeichnet; blueprint.html bettet sie immer mit ein. */\n` +
    `export const EIGENE_SYMBOLE = ${JSON.stringify(EIGENE)};\n`,
);
// Der Skill nennt Claude jeden Namen, je Gruppe eine Zeile; test/plugin.test.ts hält beides zusammen.
const skill = `${wurzel}skills/grill-studio/bausteine.md`;
const text = readFileSync(skill, 'utf8');
const anfang = text.indexOf('\n- ', text.indexOf('### Symbole'));
const ende = text.indexOf('\n\n## ', anfang);
if (text.indexOf('### Symbole') < 0 || anfang < 0 || ende < 0) throw new Error('bausteine.md hat keinen Abschnitt „### Symbole“ mit Liste');
const liste = Object.entries(gruppen).map(([gruppe, namen]) => `- ${gruppe}: ${namen.map((name) => `\`${name}\``).join(', ')}.`);
writeFileSync(skill, `${text.slice(0, anfang)}\n${liste.join('\n')}${text.slice(ende)}`);

console.log(`${Object.keys(daten).length} Symbole nach ${ziel} geschrieben (${JSON.stringify(daten).length} Zeichen).`);
