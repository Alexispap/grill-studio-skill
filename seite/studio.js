// @ts-check
import { alle } from './bausteine.js';
import {action,sheet,lang,mock,play,product} from './werkstatt.js';
import { t } from './sprache.js';
// Studio-Seite: zeigt die laufende Runde als Fragekarten und schickt sie ab, sobald die letzte beantwortet ist.
// Links steht die Gliederung des Entscheidungsbaums (gliederung.js), daneben die Produktskizze (skizze.js), rechts die
// Seitenleiste mit Steckbrief, Begriffen und ADRs (seitenleiste.js); verknuepfung.js verbindet die Entscheidungen
// überall mit ihren Teilen. Fährt man über eine Option, zeigen Skizze und Steckbrief ihre Vorschau in Rotstift
// (vorschau.js), aus der Änderung der Option ohne Rückfrage beim Server (aenderung.js). Eine Entscheidung auf dem Blatt
// Gestaltung zeigt ihre Optionen als Bildkacheln (gestaltung.js). Zustand und neue Runden kommen
// über den Ereignisstrom /ereignisse; das Abschicken geht per POST /abschicken, in der Abschluss-Runde „Passt so“ per
// POST /passt-so und das Wiederöffnen einer Entscheidung, in jeder Runde, per POST /wiederoeffnen.
// In blueprint.html (Export nach „Passt so“) liegt der Zustand eingebettet: Dann zeigt die Seite ihn nur an, ohne Server
// und ohne Fragekarte. Was nur mit dem Server geht, prüft `nurAnsicht`.
import { entwurfMit, imEntwurf, zeigbar } from './aenderung.js';
import { h } from './element.js';
import { bildkachel } from './gestaltung.js';
import { gestaltetesFenster } from './gestaltungswerte.js';
import { gliederungZeigen, WIEDEROEFFENBAR, ZUSTANDSNAMEN } from './gliederung.js';
import { melden } from './meldung.js';
import { alsEigeneAntwort, seitenleisteZeigen } from './seitenleiste.js';
import { entscheidungZeigen, skizzeZeigen } from './skizze.js';
import { verknuepfen } from './verknuepfung.js';
import { vergleichen } from './vorschau.js';

/** @typedef {import('../src/rundendaten.js').Rundendaten} Rundendaten */
/** @typedef {import('../src/rundendaten.js').Entscheidung} Entscheidung */
/** @typedef {import('../src/seite.js').Zustand} Zustand */
/** @typedef {import('../src/rundendaten.js').Wahl} Wahl */
/** @typedef {import('../src/seite.js').Skizze} Skizze */
/** @typedef {import('../src/rundendaten.js').Blatt} Blatt */
/** @typedef {import('./aenderung.js').GewaehlteOption} GewaehlteOption */
/** @typedef {{ entscheidung: string, option: string }} Vorschau */

/** Kurze Pause nach einem Klick, damit die Wahl sichtbar wird, bevor die nächste Karte kommt. */
const NACH_WAHL_MS = 230;
/**
 * Ab dieser Breite ist die Seitenleiste beim Laden ausgeklappt; schmaler nähme sie der Skizze zu viel Platz.
 * Unabhängig davon legt sie sich unter 1000 px ausgeklappt über die Skizze (studio.css).
 */
const SEITENLEISTE_OFFEN_AB = 1100;

const ansicht = {
  vorhaben: '',
  speicherort: '',
  idee: '',
  /** @type {Rundendaten | null} */
  runde: null,
  rundenId: '',
  /** @type {Zustand['runden']} Die abgeschlossenen Runden des Vorhabens. */
  runden: [],
  /** Nummer der zuletzt abgeschickten Runde, für „Runde n wird vorbereitet“; 0, solange unbekannt. */
  abgeschickt: 0,
  /** Index der sichtbaren Fragekarte. */
  karte: 0,
  /** Ist „Mehr“ auf der sichtbaren Karte aufgeklappt? */
  mehr: false,
  /** @type {string | null} Bisher getippter Text, solange das Feld „Eigene Antwort“ offen ist; sonst null. */
  eigeneEingabe: null,
  /** @type {Map<string, Wahl>} Entscheidung → Wahl in dieser Runde */
  gewaehlt: new Map(),
  /** @type {Vorschau | null} Die Option der sichtbaren Karte, über der die Maus steht oder die den Fokus hat. */
  vorschau: null,
  /** @type {string[]} Entscheidungen, die schon einmal zurückgestellt wurden */
  zurueckgestellt: [],
  /** @type {Zustand['gliederung']} */
  gliederung: [],
  sendet: false,
  hinweis: '',
  /** @type {Skizze | null} */
  skizze: null,
  /** @type {Blatt | null} Blatt im Tab; wechselt beim Fokus auf eine Fragekarte zu deren Blatt. */
  blatt: null,
  /** Runde und Entscheidung der Fragekarte, deren Blatt zuletzt erschienen ist. */
  fokus: '',
  /** @type {import('./skizze.js').Nachziehen | null} */
  nachziehen: null,
  /** @type {Zustand['offeneFragen']} */
  offeneFragen: [],
  /** @type {Zustand['begriffe']} */
  begriffe: [],
  /** @type {Zustand['adrs']} */
  adrs: [],
  /** @type {{ offen: boolean, tab: import('./seitenleiste.js').Tab }} */
  seitenleiste: { offen: window.innerWidth >= SEITENLEISTE_OFFEN_AB, tab: 'steckbrief' },
};

/** Geplanter Wechsel zur nächsten Karte nach einer Wahl; eine neue Wahl ersetzt ihn. */
let weiterNach = 0;

const dock = /** @type {HTMLElement} */ (document.getElementById('dock'));
const vorhabenEl = /** @type {HTMLElement} */ (document.getElementById('vorhaben'));
const gliederungEl = /** @type {HTMLElement} */ (document.getElementById('gliederung'));
const skizzeOrte = {
  tabs: /** @type {HTMLElement} */ (document.getElementById('blaetter')),
  flaeche: /** @type {HTMLElement} */ (document.getElementById('skizze')),
};
const seitenleisteOrte = {
  umschalter: /** @type {HTMLButtonElement} */ (document.getElementById('umschalter')),
  leiste: /** @type {HTMLElement} */ (document.getElementById('seitenleiste')),
};

const eingebettet = document.getElementById('blueprint');
/** In blueprint.html: nur ansehen. */
const nurAnsicht = eingebettet !== null;
const demo = document.getElementById('sample');
const sprache = /** @type {HTMLButtonElement} */ (document.getElementById('sprache'));
const params = new URLSearchParams(location.search);
let overview=params.get('view')==='storyboard';
if(!overview && !nurAnsicht)ansicht.seitenleiste.offen=false;
let selectedScreen='';
document.body.classList.toggle('reader',nurAnsicht);

let vergleichenAktiv=params.get('mode')!=='direct';
/** @type {string | null} */
let fixiert = null;
// Beim Vergleichen bleibt der Freitext bis zur Entscheidung an seiner Frage.
/** @type {WeakMap<object, string>} */
const freitext = new WeakMap();

const tools=h('div',{class:'tools'});
sprache.before(tools);
let scene='repair';
let focusMode=false;
let fertig=false;
const snapshot=()=>({answers:new Map(ansicht.gewaehlt),index:ansicht.karte,done:fertig});
/** @type {ReturnType<typeof snapshot>[]} */
const undo=[];
/** @type {typeof undo} */
const redo=[];
/** @param {typeof undo} from @param {typeof undo} to */
function restore(from,to){
  if(ansicht.sendet || !ansicht.runde || ansicht.eigeneEingabe!==null)return;
  const prev=from.pop();
  if(!prev)return;
  clearTimeout(weiterNach);
  to.push(snapshot());
  ansicht.gewaehlt=prev.answers;
  ansicht.vorschau=null;
  ansicht.hinweis='';
  fertig=prev.done;
  karteZeigen(prev.index);
  merken(ansicht.runde);
  zeichnen();
}
document.addEventListener('keydown',ev=>{
  if(document.querySelector('dialog[open]')||!(ev.ctrlKey||ev.metaKey)||ev.key.toLowerCase()!=='z'||ev.target instanceof HTMLInputElement)return;
  ev.preventDefault();
  if(ev.shiftKey)restore(redo,undo);else restore(undo,redo);
});
function toolbar(){
  tools.replaceChildren();
  document.body.classList.toggle('result',fertig||!!ansicht.runde?.abschluss);
  if(demo){
    const select=document.createElement('select');
    select.setAttribute('aria-label',lang('Beispiel','Example'));
    for(const [id,title] of [['repair',lang(innerWidth<371?'Werkstatt':'Reparaturcafé','Repair Café')],['fit',lang('Training','Workout')],['team',lang(innerWidth<371?'Team':'Teamzugang',innerWidth<371?'Team':'Team access')]]){
      if(id&&title)select.add(new Option(title,id,false,id===scene));
    }
    select.onchange=()=>{
      clearTimeout(weiterNach);
      scene=select.value;
      fertig=false;fixiert=null;
      ladeDemo();
    };
    tools.append(select);
  }
  if(!nurAnsicht && ansicht.runde?.entscheidungen.length){
    for(const [label,from,to,icon] of /** @type {const} */ ([[lang('Rückgängig','Undo'),undo,redo,'↶'],[lang('Wiederholen','Redo'),redo,undo,'↷']])){
      const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');
      arrow.setAttribute('viewBox','0 0 24 24');
      arrow.setAttribute('aria-hidden','true');
      const path=document.createElementNS(arrow.namespaceURI,'path');
      path.setAttribute('d','M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v2');
      if(icon==='↷')path.setAttribute('transform','translate(24 0) scale(-1 1)');
      arrow.append(path);
      tools.append(h('button',{class:'history',title:label,'aria-label':label,disabled:!from.length||ansicht.sendet||ansicht.eigeneEingabe!==null?'':null,onclick:()=>restore(from,to)},arrow));
    }
  }
  const plan=ansicht.skizze?.entwurf;
  if(plan){
    if(!demo && plan.blaetter.includes('screens')){
      const toggle=action(overview?lang('Produkt','Product'):lang('Übersicht','Overview'),()=>{
        overview=!overview;
        ansicht.blatt='screens';
        zeichnen();
      },'overview');
      tools.append(toggle);
    }
    if(!demo && ansicht.gliederung.length){
      const openList=action(lang('Fragen','Questions'),()=>{
        const d=sheet(lang('Entscheidungen','Decisions'));
        d.classList.add('question-list');
        for(const row of gliederungEl.querySelectorAll('li')){
          const button=action(row.innerText || row.textContent || '',()=>{
            d.close();
            row.querySelector('button')?.click();
          });
          button.toggleAttribute('disabled',!row.querySelector('button'));
          d.append(button);
        }
      },'question-jump');
      tools.append(openList);
    }
    const focus=action(focusMode?lang('Alle zeigen','Show all'):lang('Fokus','Focus'),()=>{
      focusMode=!focusMode; document.body.classList.toggle('focus-mode',focusMode);toolbar();
    });
    focus.setAttribute('aria-pressed',String(focusMode));
    focus.className='focus-control'; tools.append(focus);
    if(plan.testlauf?.length||plan.bausteine.some(b=>b.typ==='schritt'))tools.append(action(lang('Testlauf','Try flow'),()=>{
      play(entwurfMit(plan,gewaehlteOptionen(aktiveVorschau())));
    },'try-flow'));
    if(plan.uebergabe)tools.append(action(lang('Umsetzung','Build plan'),()=>{
      const d=sheet(lang('Umsetzung','Build plan'));
      const hand=plan.uebergabe;
      if(hand)for(const [title,lines] of /** @type {const} */ ([[lang('Anforderungen','Requirements'),hand.anforderungen],[lang('Datenmodell','Data model'),hand.datenmodell],[lang('Abnahme','Acceptance'),hand.abnahme]]))
        d.append(h('h3',{},title),...lines.map(line=>h('p',{},line)));
    }));
  }
}
/** @param {Entscheidung} e @param {string} key */
function impact(e,key){
  const affected=new Set([e.id]);
  const nodes=ansicht.runde?.baum??[];
  for(let n=0;n<nodes.length;n++){
    const before=affected.size;
    for(const b of nodes)if(b.aktiv&&b.voraussetzungen.some(id=>affected.has(id)))affected.add(b.id);
    if(before===affected.size)break;
  }
  affected.delete(e.id);
  for(const id of e.optionen.find(o=>o.key===key)?.aenderung?.gegenstandslos??[])affected.add(id);
  return nodes.filter(b=>affected.has(b.id)).map(b=>b.kurz).join(', ');
}
/** @param {string} id @param {string} key */
function conflict(id,key){
  for(const q of ansicht.runde?.entscheidungen??[]){
    const a=ansicht.gewaehlt.get(q.id);
    const choice=q.id===id?key:a&&'option' in a?a.option:null;
    const o=q.optionen.find(x=>x.key===choice);
    for(const c of o?.konflikte??[]){
      const other=ansicht.gewaehlt.get(c.entscheidung);
      if((c.entscheidung===id?key:other&&'option' in other?other.option:null)===c.option)return c.grund;
    }
  }
  return '';
}
/** @param {Entscheidung} e */
function compare(e){
  const base=ansicht.skizze?.entwurf;
  if(!base)return;
  const d=sheet(e.frage);
  d.classList.add('duett');
  const grid=h('div',{class:'alternatives'});
  const selected=ansicht.gewaehlt.get(e.id);
  const current=fixiert ?? (selected?('option' in selected?selected.option:null):imEntwurf(e));
  for(const [index,o] of e.optionen.entries()){
    const plan=entwurfMit(base,gewaehlteOptionen({entscheidung:e.id,option:o.key}));
    const deps=impact(e,o.key);
    const issue=conflict(e.id,o.key);
    const view=mock(plan,e.id);
    grid.append(h('article',{'data-current':String(o.key===current)},
      h('div',{class:'duett-title'},
        h('span',{'aria-hidden':'true'},String.fromCharCode(65+index)),
        h('h3',{},o.name),
        o.key===current?h('small',{},fixiert!==null?lang('Vorschau','Preview'):lang('Im Entwurf','In draft')):null),
      view.dataset.window?view:null,
      !view.dataset.window && !plan.steckbrief.some(s=>s.entscheidung===e.id) && !o.abwaegung
        ? h('p',{},lang('Keine eigene Ansicht für diese Option','No separate view for this option')):null,
      ...plan.steckbrief.filter(s=>s.entscheidung===e.id).map(s=>h('p',{},s.text)),
      o.abwaegung?h('p',{},o.abwaegung):null,
      deps?h('p',{},lang('Erneut prüfen · ','Review · ')+deps):null,
      issue?h('p',{role:'alert'},issue):null,
      action(lang('Ausprobieren','Preview')+' · '+String.fromCharCode(65+index),()=>{
        d.close();vergleichenAktiv=true;zeichnen();ausprobieren(o.key);
        /** @type {HTMLButtonElement | null} */ (dock.querySelector('.bestaetigen'))?.focus();
      },'primary')));
  }
  d.append(grid);
}

function beschriften() {
  const en = document.documentElement.lang === 'en';
  sprache.textContent = en ? 'DE' : 'EN';
  sprache.title = en ? 'Auf Deutsch wechseln' : 'Switch to English';
  sprache.setAttribute('aria-label', sprache.title);
  seitenleisteOrte.umschalter.textContent = t('Steckbrief');
  gliederungEl.setAttribute('aria-label', t('Entscheidungen'));
  skizzeOrte.tabs.setAttribute('aria-label', t('Blätter'));
  skizzeOrte.flaeche.setAttribute('aria-label', t('Produktskizze'));
}
if (params.get('lang') === 'en' || (demo && params.get('lang') !== 'de')) document.documentElement.lang = 'en';
beschriften();
sprache.onclick = () => {
  const lang = document.documentElement.lang === 'en' ? 'de' : 'en';
  document.documentElement.lang = lang;
  const url = new URL(location.href);
  url.searchParams.set('lang', lang);
  if (location.protocol !== 'file:') history.replaceState(null, '', url);
  beschriften();
  skizzeOrte.flaeche.replaceChildren();
  seitenleisteOrte.leiste.replaceChildren();
  if (demo) ladeDemo();
  else zeichnen();
};


const verknuepfungAuffrischen = verknuepfen(
  {
    bereiche: [gliederungEl, skizzeOrte.flaeche, seitenleisteOrte.leiste],
    dock,
    tooltip: /** @type {HTMLElement} */ (document.getElementById('tooltip')),
  },
  {
    kartenEntscheidung: () => sichtbareEntscheidung()?.id ?? null,
    anklickbar,
    anklicken: entscheidungAngeklickt,
    tooltip: tooltipInhalt,
  },
);

// Nach einer neuen Breite stehen Notizen und Leitlinien neu da: Hervorhebung und Anklickbarkeit wieder anbringen.
skizzeOrte.flaeche.addEventListener('angeordnet', () => verknuepfungAuffrischen());

// Beim Wechsel zur überlagernden Seitenleiste bleibt der Entwurf frei. Die Frage und eine laufende Eingabe bleiben stehen.
for (const grenze of [1000, 560]) {
  window.matchMedia(`(max-width:${grenze}px)`).addEventListener('change', ({ matches }) => {
    if (!matches || !ansicht.seitenleiste.offen) return;
    ansicht.seitenleiste.offen = false;
    blueprintZeichnen();
  });
}

if (!nurAnsicht && !demo) {
  new EventSource('ereignisse').addEventListener('zustand', (ereignis) => {
    zustandUebernehmen(JSON.parse(/** @type {MessageEvent<string>} */ (ereignis).data));
  });
}

// Nur bestätigte Antworten dieser noch unvollständigen Runde, nur im aktuellen Tab.
const ZWISCHENSTAND = 'grill-studio:antworten';
/** @param {Rundendaten} runde */
function merken(runde) {
  if (demo || !ansicht.rundenId || ansicht.gewaehlt.size === runde.entscheidungen.length) return;
  try {
    const wahlen = runde.entscheidungen.map((e) => ansicht.gewaehlt.get(e.id));
    sessionStorage.setItem(ZWISCHENSTAND, JSON.stringify({ id: ansicht.rundenId, wahlen }));
  } catch {
    // Auch ohne Browserspeicher lässt sich die Runde beantworten.
  }
}

/** @param {Rundendaten | null} runde */
function wiederherstellen(runde) {
  if (nurAnsicht || demo) return;
  try {
    if (!runde || !ansicht.rundenId) return sessionStorage.removeItem(ZWISCHENSTAND);
    const stand = JSON.parse(sessionStorage.getItem(ZWISCHENSTAND) ?? 'null');
    if (stand?.id !== ansicht.rundenId || !Array.isArray(stand.wahlen)) return sessionStorage.removeItem(ZWISCHENSTAND);
    for (const [i, e] of runde.entscheidungen.entries()) {
      const w = stand.wahlen[i];
      if (e.optionen.some((o) => o.key === w?.option)) ansicht.gewaehlt.set(e.id, { option: w.option });
      else if (w?.spaeter === true) ansicht.gewaehlt.set(e.id, { spaeter: true });
      else if (typeof w?.eigeneAntwort === 'string' && w.eigeneAntwort.trim()) {
        ansicht.gewaehlt.set(e.id, { eigeneAntwort: w.eigeneAntwort });
      }
    }
    const offen = runde.entscheidungen.findIndex((e) => !ansicht.gewaehlt.has(e.id));
    if (offen >= 0) ansicht.karte = offen;
  } catch {
    // Gesperrter Speicher oder unlesbarer Zwischenstand.
  }
}

/** @param {Zustand} zustand */
function zustandUebernehmen(zustand) {
  ansicht.speicherort = zustand.speicherort ?? '';
  ansicht.vorhaben = zustand.vorhaben;
  ansicht.idee = zustand.idee;
  ansicht.zurueckgestellt = zustand.zurueckgestellt;
  ansicht.gliederung = zustand.gliederung;
  ansicht.offeneFragen = zustand.offeneFragen;
  ansicht.begriffe = zustand.begriffe;
  ansicht.adrs = zustand.adrs;
  // Dieselbe Runde nach einem Neuverbinden behält ihre bisherigen Antworten.
  if (!zustand.runde || zustand.rundenId !== ansicht.rundenId) {
    fixiert = null;
    undo.length=redo.length=0;
    document.querySelector('dialog')?.close();
    ansicht.rundenId = zustand.rundenId ?? '';
    ansicht.vorschau = null;
    ansicht.karte = 0;
    ansicht.mehr = false;
    ansicht.eigeneEingabe = null;
    ansicht.gewaehlt = new Map();
    ansicht.hinweis = '';
    wiederherstellen(zustand.runde);
  }
  ansicht.runde = zustand.runde;
  ansicht.runden = zustand.runden;
  // Nach dem Fortsetzen oder Neuladen weiß nur der Server, welche Runde zuletzt abgeschickt wurde.
  ansicht.abgeschickt = zustand.runden.at(-1)?.daten.runde ?? 0;
  ansicht.sendet = false;
  tuscheUebernehmen(zustand.skizze ?? null);
  zeichnen();
}

/** Was neu in Tusche steht, zieht sich nach; beim ersten Zustand nach dem Laden steht es schon da. @param {Skizze | null} skizze */
function tuscheUebernehmen(skizze) {
  const vorher = ansicht.skizze ? new Set(ansicht.skizze.inTusche) : null;
  ansicht.skizze = skizze;
  const neu = vorher && skizze ? skizze.inTusche.filter((id) => !vorher.has(id)) : [];
  if (neu.length) ansicht.nachziehen = { seit: performance.now(), entscheidungen: new Set(neu) };
}

/**
 * Ein Teil der Skizze steht nach seiner Entscheidung, Bestand als Bestand; ohne beides steht er wie das, worin er steckt.
 * @param {{ entscheidung?: string, bestand?: true }} teil @returns {import('./baukasten.js').Darstellung | null}
 */
function darstellung(teil) {
  if (teil.bestand) return 'bestand';
  return teil.entscheidung ? darstellungDerEntscheidung(teil.entscheidung) : null;
}

/**
 * Entschieden ist, was der Server in Tusche meldet. Was Zu prüfen ist, steht in Ocker, bis es abgeschickt ist, auch mit
 * gewählter Antwort (wie im Prototyp). Gewählt (noch nicht abgeschickt) zeigen Skizze und Steckbrief bei einer Option,
 * die der Entwurf zeigen kann: der, mit der er aufgelöst ist, oder einer Option mit Änderung. Eine eigene Antwort bleibt
 * Entwurf bis zur nächsten Runde.
 * @param {string} id @returns {import('./baukasten.js').Darstellung}
 */
function darstellungDerEntscheidung(id) {
  if (demo && fertig && ansicht.gewaehlt.has(id)) return 'entschieden';
  if (ansicht.skizze?.inTusche.includes(id)) return 'entschieden';
  if (zuPruefen(id)) return 'zu-pruefen';
  const e = ansicht.runde?.entscheidungen.find((x) => x.id === id);
  const wahl = e && ansicht.gewaehlt.get(e.id);
  return wahl && 'option' in wahl && zeigbar(e, wahl.option) ? 'gewaehlt' : 'entwurf';
}

/** Ob eine Entscheidung Zu prüfen ist; das leitet der Server ab und meldet es in der Gliederung. @param {string} id */
function zuPruefen(id) {
  return ansicht.gliederung.some((e) => e.id === id && e.zustand === 'zuPruefen');
}

/**
 * Die gewählten Optionen der laufenden Runde in der Reihenfolge der Karten. `vorschau` setzt für ihre Entscheidung
 * deren Option ein, und zwar zuletzt: Ändert eine andere gewählte Option denselben Baustein, zeigt die Vorschau trotzdem,
 * was ihre Option daraus macht.
 * @param {Vorschau | null} vorschau @returns {GewaehlteOption[]}
 */
function gewaehlteOptionen(vorschau) {
  /** @type {GewaehlteOption[]} */
  const liste = [];
  for (const e of ansicht.runde?.entscheidungen ?? []) {
    const wahl = ansicht.gewaehlt.get(e.id);
    if (e.id !== vorschau?.entscheidung && wahl && 'option' in wahl) liste.push({ entscheidung: e, option: wahl.option });
  }
  const e = vorschau && ansicht.runde?.entscheidungen.find((x) => x.id === vorschau.entscheidung);
  if (vorschau && e) liste.push({ entscheidung: e, option: vorschau.option });
  return liste;
}

/** Die Entscheidung der sichtbaren Fragekarte, solange ihre Runde nicht abgeschickt ist. */
function sichtbareEntscheidung() {
  return ansicht.sendet ? undefined : ansicht.runde?.entscheidungen[ansicht.karte];
}

/** Die Vorschau, sofern sie zur sichtbaren Fragekarte gehört. */
function aktiveVorschau() {
  if (fertig) return null;
  return ansicht.vorschau?.entscheidung === sichtbareEntscheidung()?.id ? ansicht.vorschau : null;
}

/** Zeigt die Vorschau einer Option der sichtbaren Karte, `null` beendet sie. @param {string | null} option */
function vorschauZeigen(option) {
  if (fertig) return;
  if (fixiert !== null) option = fixiert;
  const e = sichtbareEntscheidung();
  const neu = e && option !== null ? { entscheidung: e.id, option } : null;
  if (neu?.entscheidung === ansicht.vorschau?.entscheidung && neu?.option === ansicht.vorschau?.option) return;
  ansicht.vorschau = neu;
  blueprintZeichnen();
  folgeAnzeigen();
}

/**
 * Die eigene Antwort einer Entscheidung, die der Entwurf noch nicht zeigt: in der laufenden Runde die gewählte,
 * sonst eine abgeschickte, die Claude noch nicht eingezeichnet hat. @param {string} id
 */
function eigeneAntwort(id) {
  if (aktiveVorschau()?.entscheidung === id) return null; // die Vorschau zeigt, was die Option aus den Zeilen macht
  const wahl = ansicht.runde?.entscheidungen.some((e) => e.id === id) ? ansicht.gewaehlt.get(id) : undefined;
  if (wahl) return 'eigeneAntwort' in wahl ? wahl.eigeneAntwort : null;
  return ansicht.skizze?.eigeneAntworten.find((a) => a.entscheidung === id)?.eigeneAntwort ?? null;
}

/** Beantwortet die sichtbare Karte und geht nach einer kurzen Pause weiter. @param {Wahl} wahl */
function waehlen(wahl) {
  fixiert = null;
  ansicht.vorschau = null;
  const runde = ansicht.runde;
  const e = runde?.entscheidungen[ansicht.karte];
  if (!runde || !e || ansicht.sendet) return;
  const issue='option' in wahl?conflict(e.id,wahl.option):'';
  if(issue){ansicht.hinweis=issue;zeichnen();return;}
  undo.push(snapshot());
  if(undo.length>60)undo.shift();
  redo.length=0;
  freitext.delete(e);
  ansicht.gewaehlt.set(e.id, wahl);
  merken(runde);
  ansicht.eigeneEingabe = null;
  ansicht.hinweis = '';
  zeichnen();
  clearTimeout(weiterNach);
  weiterNach = window.setTimeout(() => {
    if (demo && ansicht.runde) weiter(ansicht.runde);
    else if (ansicht.runde === runde) weiter(runde);
  }, NACH_WAHL_MS);
}

/** Zur nächsten unbeantworteten Karte; ist keine mehr offen, geht die Runde an Claude. @param {Rundendaten} runde */
function weiter(runde) {
  const n = runde.entscheidungen.length;
  for (let schritt = 1; schritt <= n; schritt++) {
    const i = (ansicht.karte + schritt) % n;
    if (!ansicht.gewaehlt.has(/** @type {Entscheidung} */ (runde.entscheidungen[i]).id)) {
      karteZeigen(i);
      return zeichnen();
    }
  }
  if (demo) {
    ansicht.vorschau = null;
    fertig = true;
    zeichnen();
    return;
  }
  void abschicken(runde);
}

/** @param {Rundendaten} runde */
async function abschicken(runde) {
  if (ansicht.sendet) return;
  const vorher = ansicht.abgeschickt;
  ansicht.sendet = true;
  ansicht.abgeschickt = runde.runde;
  zeichnen();
  const antworten = runde.entscheidungen.map((e) => ({ entscheidung: e.id, ...ansicht.gewaehlt.get(e.id) }));
  const antwort = await fetch('abschicken', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ runde: runde.runde, antworten }),
  }).catch(() => null);
  if (antwort?.ok || ansicht.runde !== runde) return;
  ansicht.sendet = false;
  ansicht.abgeschickt = vorher;
  ansicht.hinweis = t('Abschicken hat nicht geklappt. Noch einmal wählen.');
  zeichnen();
}

/** Index der Fragekarte einer Entscheidung in der laufenden Runde; -1, wenn sie nicht gefragt ist oder schon abgeschickt wird. @param {string} id */
function kartenIndex(id) {
  return ansicht.sendet ? -1 : (ansicht.runde?.entscheidungen.findIndex((e) => e.id === id) ?? -1);
}

/**
 * Was ein Klick auf eine Entscheidung bewirkt: Ist sie in der laufenden Runde gefragt, springt er zu ihrer Fragekarte;
 * ist sie entschieden, öffnet er sie wieder, solange eine Runde wartet. Eine offene oder zurückgestellte Entscheidung
 * sagt, wann sie dran ist, auch während Claude die nächste Runde vorbereitet; vorziehen lässt sie sich nicht. In
 * blueprint.html bewirkt er nichts.
 * @param {string} id @returns {'karte' | 'wiederoeffnen' | 'hinweis' | null}
 */
function klickAuf(id) {
  if (nurAnsicht) return null;
  if (kartenIndex(id) >= 0) return 'karte';
  const zustand = ansicht.gliederung.find((e) => e.id === id)?.zustand;
  if (zustand === undefined) return null;
  if (WIEDEROEFFENBAR.has(zustand)) return ansicht.runde && !ansicht.sendet ? 'wiederoeffnen' : null;
  return zustand === 'offen' || zustand === 'zurueckgestellt' ? 'hinweis' : null;
}

/** @param {string} id */
function anklickbar(id) {
  return klickAuf(id) !== null;
}

/** @param {string} id */
function entscheidungAngeklickt(id) {
  const klick = klickAuf(id);
  if (klick === 'karte') return zuKarte(kartenIndex(id));
  if (klick === 'wiederoeffnen') return void wiederoeffnen(id);
  const e = ansicht.gliederung.find((x) => x.id === id);
  if (klick !== 'hinweis' || !e) return;
  if (e.zustand === 'zurueckgestellt') melden(t('Zurückgestellt: kommt wieder, wenn sonst nichts mehr offen ist'));
  else melden(e.wartetAuf ? `${t('Wartet auf')}: ${e.wartetAuf.join(', ')}` : t('Kommt in der nächsten Runde'));
}

/**
 * Öffnet eine Entscheidung wieder. In der Abschluss-Runde endet sie damit; sonst kommt die Entscheidung mit dem
 * Abschicken dieser Runde an Claude, und der Server zeigt gleich, was nun offen und was Zu prüfen ist.
 * @param {string} id
 */
async function wiederoeffnen(id) {
  const runde = ansicht.runde;
  if (!runde) return;
  if (runde.abschluss) return abschliessen('wiederoeffnen', { entscheidung: id });
  const antwort = await fetch('wiederoeffnen', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ runde: runde.runde, entscheidung: id }),
  }).catch(() => null);
  melden(antwort?.ok ? t('Kommt in der nächsten Runde wieder') : t('Wiederöffnen hat nicht geklappt. Noch einmal versuchen.'));
}

/** @param {number} i */
function zuKarte(i) {
  if (demo) { fertig = false; clearTimeout(weiterNach); }
  fixiert = null;
  ansicht.vorschau = null;
  selbstBedient();
  karteZeigen(i);
  zeichnen();
}

/**
 * Wer in der Pause nach einer Wahl selbst weiterbedient, bleibt, wo er ist: Der geplante Wechsel
 * zur nächsten Karte entfällt. Ist schon alles beantwortet, bleibt das Abschicken geplant.
 */
function selbstBedient() {
  const runde = ansicht.runde;
  if (runde?.entscheidungen.every((e) => ansicht.gewaehlt.has(e.id))) return;
  clearTimeout(weiterNach);
}

/** Wechselt die sichtbare Karte; „Mehr“ und das Feld „Eigene Antwort“ schließen dabei. @param {number} i */
function karteZeigen(i) {
  fixiert = null;
  if (i !== ansicht.karte) {
    ansicht.mehr = false;
    ansicht.eigeneEingabe = null;
    ansicht.vorschau = null;
  }
  ansicht.karte = i;
}

/** Übernimmt den Text aus dem Feld „Eigene Antwort“; leer bleibt das Feld offen. */
function eigeneUebernehmen() {
  const text = (ansicht.eigeneEingabe ?? '').trim();
  if (text) waehlen({ eigeneAntwort: text });
  else feldFokussieren();
}

/**
 * Die vormarkierte Antwort: eine schon gewählte Option oder eigene Antwort, sonst bei Zu prüfen die alte Antwort,
 * sonst die Empfehlung. @param {Entscheidung} e
 */
function vormarkiert(e) {
  const wahl = ansicht.gewaehlt.get(e.id);
  return wahl && !('spaeter' in wahl) ? wahl : { option: imEntwurf(e) };
}

// Tastatur: 1–4 wählt, Enter übernimmt die vormarkierte Antwort, Pfeiltasten blättern.
document.addEventListener('keydown', (ereignis) => {
  if (document.querySelector('dialog[open]')) return;
  if (ereignis.defaultPrevented || ereignis.isComposing || ereignis.altKey || ereignis.ctrlKey || ereignis.metaKey) return;
  const ziel = ereignis.target instanceof Element ? ereignis.target : null;
  if (ziel?.closest('input, textarea, select, [contenteditable]')) return;
  const runde = ansicht.runde;
  // Die Abschluss-Runde hat keine Fragekarte; „Passt so“ geht bewusst nur über den Knopf, nicht über ein Enter zu viel.
  const e = runde?.entscheidungen[ansicht.karte];
  if (!runde || !e || ansicht.sendet || fertig) return;
  if (ereignis.key === 'Escape' && fixiert !== null) {
    fixiert = null;
    ansicht.vorschau = null;
    return zeichnen();
  }
  const n = runde.entscheidungen.length;
  if (/^[1-9]$/.test(ereignis.key)) {
    const option = e.optionen[Number(ereignis.key) - 1];
    if (!option || ereignis.repeat) return;
    ereignis.preventDefault();
    ausprobieren(option.key);
  } else if (ereignis.key === 'Enter') {
    if (ziel?.closest('button, a') || ereignis.repeat) return; // Enter auf einem Knopf löst diesen aus
    ereignis.preventDefault();
    if (ansicht.eigeneEingabe !== null) eigeneUebernehmen(); // auch, wenn das offene Feld den Fokus verloren hat
    else if (vergleichenAktiv) {
      if (fixiert !== null) waehlen({ option: fixiert });
      else ausprobieren(imEntwurf(e));
    } else waehlen(vormarkiert(e));
  } else if (ereignis.key === 'ArrowRight' || ereignis.key === 'ArrowLeft') {
    ereignis.preventDefault();
    zuKarte((ansicht.karte + (ereignis.key === 'ArrowRight' ? 1 : -1) + n) % n);
  }
});

function zeichnen() {
  if(demo && ansicht.runde && ansicht.runde.entscheidungen.length!==(branch()?4:3)){
    ladeDemo();
    return;
  }
  toolbar();
  vorhabenEl.textContent = ansicht.vorhaben;
  document.title = ansicht.vorhaben ? `${ansicht.vorhaben} · grill-studio` : 'grill-studio';
  const runde = ansicht.runde;
  const karte = runde?.entscheidungen[ansicht.karte];
  const eintraege = sichtbareGliederung();
  gliederungZeigen(gliederungEl, { eintraege, aktuell: fertig ? null : sichtbareEntscheidung()?.id ?? null, anklickbar });
  // Answers chosen in this tab are provisional until the round is sent.
  const zeilen = gliederungEl.querySelectorAll('li');
  const fragen = new Map(runde?.entscheidungen.map(e => [e.id, e]));
  for (const [i, entry] of eintraege.entries()) {
    const wahl = ansicht.gewaehlt.get(entry.id);
    if (!wahl || !runde) continue;
    const frage = fragen.get(entry.id);
    const text = 'option' in wahl ? frage?.optionen.find(o => o.key === wahl.option)?.name
      : 'eigeneAntwort' in wahl ? wahl.eigeneAntwort : t('Später');
    if (text) zeilen[i]?.querySelector('.kurz')?.append(h('small',{class:'antwort-zeile','aria-hidden':'true',title:text},text));
  }
  const answered=eintraege.filter(entry=>{
    const choice=ansicht.gewaehlt.get(entry.id);
    return choice ? !('spaeter' in choice) : entry.zustand==='entschieden';
  }).length;
  const count=gliederungEl.querySelector('.gliederung-kopf span:last-child');
  if(count && !overview)count.textContent=answered+'/'+eintraege.length;
  gliederungEl.style.setProperty('--progress',answered*100/Math.max(1,eintraege.length)+'%');
  document.body.classList.toggle('interview',!!karte && !fertig && !nurAnsicht && !overview);
  if(karte && !overview && !nurAnsicht && !fertig && eintraege.length){
    gliederungEl.prepend(h('div',{class:'folio-project'},
      h('small',{},lang('Projekt','Project')),h('strong',{},ansicht.vorhaben),h('p',{},ansicht.idee)));
  }
  const neuerFokus = runde && karte && `${runde.runde}:${karte.id}` !== ansicht.fokus;
  if (neuerFokus) {
    ansicht.fokus = `${runde.runde}:${karte.id}`;
    selectedScreen='';
    ansicht.blatt = !overview && karte.blatt==='gestaltung' && ansicht.skizze?.entwurf.blaetter.includes('screens') ? 'screens' : karte.blatt;
  }
  blueprintZeichnen();
  // Mit der Fragekarte erscheint ihr Blatt und, was ihre Entscheidung dort geformt hat.
  if (neuerFokus) {
    dock.scrollTop = 0;
    entscheidungZeigen(skizzeOrte.flaeche, karte.id);
  }
  if (nurAnsicht) return dock.replaceChildren();
  if (runde?.abschluss) return dock.replaceChildren(abschluss());
  const letztes = ansicht.runden.at(-1)?.ergebnis;
  if (!runde && letztes?.art === 'passtSo') return dock.replaceChildren(geschrieben(letztes.dateien));
  if (!runde || ansicht.sendet) return dock.replaceChildren(denkt());
  if (fertig) return ergebnisZeigen(runde);
  dock.replaceChildren(fragekarte(runde));
  if(neuerFokus)dock.scrollTop=0;
  if (ansicht.eigeneEingabe !== null) feldFokussieren();
  if (aktiveVorschau()) folgeAnzeigen();
}

/**
 * Produktskizze und Seitenleiste: der Entwurf mit den gewählten Optionen, während einer Vorschau verglichen mit dem
 * Entwurf unter ihrer Option.
 */
function blueprintZeichnen() {
  const entwurf = ansicht.skizze?.entwurf;
  const jetzt = entwurf ? entwurfMit(entwurf, gewaehlteOptionen(null)) : null;
  const vorschau = aktiveVorschau();
  const mitVorschau = entwurf && vorschau ? entwurfMit(entwurf, gewaehlteOptionen(vorschau)) : null;
  const vergleich = jetzt && vorschau && mitVorschau ? vergleichen(mitEigenerAntwort(jetzt, vorschau.entscheidung), mitVorschau) : null;
  const vorschauBlaetter = new Set(vergleich?.blaetter);
  if (jetzt && mitVorschau && gestaltungAnders(jetzt, mitVorschau)) vorschauBlaetter.add('gestaltung');
  const currentPlan=mitVorschau??jetzt;
  skizzeZeigen(skizzeOrte, {
    produkt: !overview && currentPlan ? ()=>product(currentPlan, fertig?undefined:sichtbareEntscheidung()?.id,vorschau?undefined:selectedScreen,value=>{selectedScreen=value}) : undefined,
    entwurf: jetzt && vergleich ? { ...jetzt, bausteine: vergleich.bausteine } : jetzt,
    alteFassung: ansicht.skizze?.alteFassung === true,
    blatt: ansicht.blatt,
    darstellung,
    vorschau: (id) => vergleich?.art.get(id) ?? null,
    vorschauBlaetter,
    nachziehen: ansicht.nachziehen,
    name: (id) => ansicht.gliederung.find((e) => e.id === id)?.kurz ?? null,
    blattWaehlen: (blatt) => {
      selectedScreen='';
      ansicht.blatt = blatt;
      zeichnen();
    },
    gestaltung: jetzt?.gestaltung
      ? { entwurf: jetzt, vorschau: mitVorschau, vorhaben: ansicht.vorhaben, idee: ansicht.idee, darstellung: darstellungDerEntscheidung, eigeneAntwort }
      : null,
  });
  seitenleisteZeigen(seitenleisteOrte, {
    ...ansicht.seitenleiste,
    vorhaben: ansicht.vorhaben,
    idee: ansicht.idee,
    steckbrief: vergleich?.steckbrief ?? jetzt?.steckbrief ?? [],
    offeneFragen: ansicht.offeneFragen,
    begriffe: ansicht.begriffe,
    adrs: ansicht.adrs,
    darstellung: darstellungDerEntscheidung,
    eigeneAntwort,
    umschalten: () => {
      ansicht.seitenleiste.offen = !ansicht.seitenleiste.offen;
      zeichnen();
    },
    tabWaehlen: (tab) => {
      ansicht.seitenleiste.tab = tab;
      zeichnen();
    },
  });
  verknuepfungAuffrischen();
}

/**
 * Ob das Blatt Gestaltung unter einer Option anders aussieht: andere Gestaltungswerte oder ein verändertes Fenster.
 * @param {import('../src/rundendaten.js').Entwurf} vorher @param {import('../src/rundendaten.js').Entwurf} nachher
 */
function gestaltungAnders(vorher, nachher) {
  if (!vorher.gestaltung) return false;
  const bild = (/** @type {typeof vorher} */ entwurf) => JSON.stringify([entwurf.gestaltung, gestaltetesFenster(entwurf)?.fenster]);
  return bild(vorher) !== bild(nachher);
}

/**
 * Die Gliederung ohne die Entscheidungen, die eine gewählte Option der laufenden Runde gegenstandslos macht: Wie ihre
 * Teile in Skizze und Steckbrief verschwinden sie schon vor dem Abschicken. Nach dem Abschicken blendet der Server sie aus.
 */
function sichtbareGliederung() {
  const gefragt = new Set(ansicht.runde?.entscheidungen.map((e) => e.id));
  const gegenstandslos = new Set(
    gewaehlteOptionen(null).flatMap(
      ({ entscheidung, option }) => entscheidung.optionen.find((o) => o.key === option)?.aenderung?.gegenstandslos ?? [],
    ),
  );
  return ansicht.gliederung.filter((e) => gefragt.has(e.id) || !gegenstandslos.has(e.id));
}

/**
 * Der Entwurf, wie der Steckbrief ihn zeigt, wenn die Entscheidung eine gewählte eigene Antwort hat: statt ihrer Zeilen
 * eine Zeile mit der eigenen Antwort. So vergleicht die Vorschau mit dem, was zu sehen ist.
 * @param {import('../src/rundendaten.js').Entwurf} entwurf @param {string} id
 */
function mitEigenerAntwort(entwurf, id) {
  const wahl = ansicht.gewaehlt.get(id);
  const erste = entwurf.steckbrief.find((z) => z.entscheidung === id);
  if (!wahl || !('eigeneAntwort' in wahl) || !erste) return entwurf;
  const zeile = { abschnitt: erste.abschnitt, text: alsEigeneAntwort(wahl.eigeneAntwort), entscheidung: id };
  const steckbrief = entwurf.steckbrief.flatMap((z) => (z === erste ? [zeile] : z.entscheidung === id ? [] : [z]));
  return { ...entwurf, steckbrief };
}

// Vorschau: über einer Option der Fragekarte oder mit dem Fokus auf ihr; die Karte trägt den Key in data-option.
/** @param {EventTarget | null} ziel */
const optionUnter = (ziel) => (ziel instanceof Element ? (ziel.closest('[data-option]')?.getAttribute('data-option') ?? null) : null);
dock.addEventListener('mouseover', (ereignis) => vorschauZeigen(optionUnter(ereignis.target)));
dock.addEventListener('mouseleave', () => vorschauZeigen(null));
dock.addEventListener('focusin', (ereignis) => vorschauZeigen(optionUnter(ereignis.target)));
dock.addEventListener('focusout', (ereignis) => {
  if (!dock.contains(/** @type {Node | null} */ (ereignis.relatedTarget))) vorschauZeigen(null);
});

function feldFokussieren() {
  const feld = dock.querySelector('input');
  feld?.focus();
  feld?.setSelectionRange(feld.value.length, feld.value.length);
}

/**
 * Tooltip über einem Teil der Skizze, einer Entscheidung an ihrem Rand oder einem Eintrag der Gliederung: die
 * Entscheidung mit ihrem Zustand, wenn entschieden mit der Antwort, und worauf sie noch wartet. Ein Teil gehört zur
 * Entscheidung, die er selbst nennt, sonst zu der des Teils, in dem er steckt. Bestand zeigt nur „Bestand“, ein Teil
 * ohne Entscheidung „Entwurf“.
 * @param {Element} ziel @returns {import('./verknuepfung.js').Tooltip | null}
 */
function tooltipInhalt(ziel) {
  const stelle = ziel.closest('.gliederung li, .bogen [data-entscheidung], .bogen [data-bestand], .stilblatt [data-entscheidung]');
  if (!stelle) return ziel.closest('.bild [data-baustein], .stufe-inhalt [data-baustein]') ? { titel: t('Entwurf') } : null;
  const id = stelle.getAttribute('data-entscheidung');
  if (id === null) return { titel: t('Bestand') };
  const e = ansicht.gliederung.find((x) => x.id === id);
  if (!e) return null;
  const wartet = e.wartetAuf ? `${t('wartet auf')} ${e.wartetAuf.join(', ')}` : null;
  return { titel: e.kurz, zusatz: [t(ZUSTANDSNAMEN[e.zustand]), e.antwort, wartet].filter(Boolean).join(' · ') };
}

/**
 * Die Abschluss-Runde: Ist nichts mehr offen, bestätigt ein einziger Knopf das gemeinsame Verständnis. Gezählt wird,
 * was in Tusche steht; in der Abschluss-Runde ist das alles Entschiedene.
 */
function speicherHinweis(exportieren = false) {
  if (!ansicht.speicherort || demo || nurAnsicht) return null;
  const en = document.documentElement.lang === 'en';
  const label = exportieren
    ? (en ? 'Export here · Existing files are backed up' : 'Export hierhin · Vorhandene Dateien werden gesichert')
    : (en ? 'Saved locally after each round' : 'Lokale Speicherung nach jeder Runde');
  return h('div', {class:'speicherort'}, h('strong',{},label), h('span',{dir:'auto'},ansicht.speicherort));
}

function abschluss() {
  /** @param {number} n @param {string} eins @param {string} mehrere */
  const anzahl = (n, eins, mehrere) => `${n} ${n === 1 ? eins : mehrere}`;
  const offen = ansicht.offeneFragen.length;
  const knopf = h('button', { class: 'passt-so', onclick: () => void abschliessen('passt-so') }, t('Passt so'));
  /** @type {HTMLButtonElement} */ (knopf).disabled = ansicht.sendet;
  return h(
    'div',
    { class: 'abschluss' },
    h(
      'div',
      {},
      h('h2', {}, t('Alles entschieden')),
      h(
        'p',
        {},
        [anzahl(ansicht.skizze?.inTusche.length ?? 0, t('Entscheidung'), t('Entscheidungen')), offen ? anzahl(offen, t('Offene Frage'), t('Offene Fragen')) : '']
          .filter(Boolean)
          .join(' · '),
      ),
      ansicht.hinweis ? h('p', { class: 'hinweis', role: 'alert' }, ansicht.hinweis) : null,
    ),
    speicherHinweis(true),
    knopf,
  );
}

/** Nach „Passt so“: wo blueprint.html und steckbrief.md liegen. @param {string[]} dateien Pfade relativ zum Repo */
function geschrieben(dateien) {
  const ordner = dateien[0]?.slice(0, dateien[0].lastIndexOf('/') + 1) ?? '';
  const namen = dateien.map((d) => d.slice(d.lastIndexOf('/') + 1));
  return h(
    'div',
    { class: 'abschluss' },
    h('div', {}, h('h2', {}, t('Blueprint geschrieben')), dateien.length ? h('code', {}, [ordner, ...namen].join(' · ')) : null),
  );
}

/**
 * Meldet in der Abschluss-Runde „Passt so“ oder eine Entscheidung, die wieder geöffnet wird. Scheitert es, steht der
 * Grund unter „Alles entschieden“, und ein neuer Klick versucht es noch einmal.
 * @param {'passt-so' | 'wiederoeffnen'} pfad @param {Record<string, string>} [mehr]
 */
async function abschliessen(pfad, mehr = {}) {
  const runde = ansicht.runde;
  if (!runde?.abschluss || ansicht.sendet) return;
  ansicht.sendet = true;
  ansicht.hinweis = '';
  zeichnen();
  const antwort = await fetch(pfad, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ runde: runde.runde, ...mehr }),
  }).catch(() => null);
  if (antwort?.ok || ansicht.runde !== runde) return;
  ansicht.sendet = false;
  ansicht.hinweis = (await antwort?.text().catch(() => '')) || t('Das ist nicht angekommen. Noch einmal versuchen.');
  zeichnen();
}

function denkt() {
  const kritzel = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  kritzel.setAttribute('width', '34');
  kritzel.setAttribute('height', '18');
  kritzel.setAttribute('viewBox', '0 0 34 18');
  kritzel.setAttribute('aria-hidden', 'true');
  kritzel.innerHTML = '<path d="M2 12 C6 2, 10 16, 14 8 S22 4, 25 11 S30 12, 32 6"/>';
  const text = ansicht.abgeschickt ? (document.documentElement.lang === 'en' ? `Preparing round ${ansicht.abgeschickt + 1}…` : `Runde ${ansicht.abgeschickt + 1} wird vorbereitet…`) : t('Die Runde wird vorbereitet…');
  return h('div', { class: 'denkt' }, kritzel, text);
}

/**
 * Die Fragekarte. Kommt eine Entscheidung Zu prüfen zurück, trägt sie das im Kopf, und ihre alte Antwort ist als
 * „Bisher“ vormarkiert. Liegt ihr Blatt auf Gestaltung, sind ihre Optionen Bildkacheln: je Option das gestaltete Fenster,
 * wie es mit ihr und den übrigen gewählten Optionen aussähe.
 * @param {Rundendaten} runde
 */
function fragekarte(runde) {
  const e = /** @type {Entscheidung} */ (runde.entscheidungen[ansicht.karte]);
  const wahl = ansicht.gewaehlt.get(e.id);
  const entwurf = e.blatt === 'gestaltung' && !ansicht.skizze?.alteFassung ? ansicht.skizze?.entwurf : undefined;
  const mitBild = entwurf?.gestaltung ? entwurf : null;
  const inlineIntro = !overview && e.mehr.trim().length <= 220;
  const optionen = e.optionen.map((o, i) => {
    const marken = [o.key === e.vormarkiert ? t('Bisher') : '', o.key === e.empfehlung ? t('Empfehlung') : ''].filter(Boolean);
    return h(
      'button',
      {
        class: ['option', mitBild ? 'kachel' : '', o.key === e.empfehlung ? 'empfohlen' : '', o.key === e.vormarkiert ? 'vormarkiert' : ''].filter(Boolean).join(' '),
        'data-option': o.key,
        'aria-pressed': String(fixiert !== null ? fixiert === o.key : wahl !== undefined && 'option' in wahl && wahl.option === o.key),
        'data-testwahl': String(fixiert === o.key),
        onclick: () => ausprobieren(o.key),
      },
      mitBild ? bildkachel(entwurfMit(mitBild, gewaehlteOptionen({ entscheidung: e.id, option: o.key }))) : null,
      h('span', { class: 'ziffer', 'aria-hidden': 'true' }, String(i + 1)),
      h('span', { class: 'name' }, o.name),
      !mitBild && ansicht.skizze ? previewLabel(e,o) : null,
      marken.length ? h('span', { class: 'empfehlung' }, marken.join(' · ')) : null,
    );
  });
  return h(
    'article',
    { class: 'karte', 'aria-label': t('Fragekarte') },
    h(
      'div',
      { class: 'karte-kopf' },
      h('span', { class: 'rundennr' }, `${t('Runde')} ${runde.runde} · ${ansicht.karte + 1}/${runde.entscheidungen.length}`),
      h('button', {class:'modus', 'aria-pressed':String(vergleichenAktiv), onclick: () => {
        vergleichenAktiv = !vergleichenAktiv;
        fixiert = null;
        ansicht.vorschau = null;
        zeichnen();
        /** @type {HTMLElement | null} */ (dock.querySelector('button.modus'))?.focus();
      }}, lang('Vorschau','Preview')),
      ansicht.skizze ? action(lang('A/B-Vergleich','Compare A/B'),()=>compare(e),'variants') : null,
      zuPruefen(e.id) ? h('span', { class: 'marke-zustand zu-pruefen' }, t('Zu prüfen')) : null,
      ansicht.zurueckgestellt.includes(e.id) ? h('span', { class: 'marke-zustand' }, t('Zurückgestellt')) : null,
      e.mehr.trim() && (!inlineIntro || e.optionen.some(o=>o.abwaegung))
        ? h(
            'button',
            {
              class: 'mehr-knopf',
              'aria-expanded': String(ansicht.mehr),
              onclick: () => {
                selbstBedient();
                ansicht.mehr = !ansicht.mehr;
                zeichnen();
              },
            },
            ansicht.mehr ? t('Weniger') : t('Mehr'),
          )
        : null,
    ),
    h('h2', { class: e.frage.length>75?'frage long-question':'frage' }, e.frage),
    !ansicht.mehr && inlineIntro && e.mehr.trim() ? h('p',{class:'intro'},e.mehr) : null,
    ansicht.mehr ? h('p', { class: 'mehr' }, e.mehr,...e.optionen.filter(o=>o.abwaegung).map(o=>h('span',{class:'trade'},o.name+' · '+o.abwaegung))) : null,
    speicherHinweis(),
    h('div', { class: mitBild ? 'optionen kacheln' : 'optionen', role: 'group', 'aria-label': t('Optionen') }, ...optionen),
    h(
      'div',
      { class: 'karte-fuss' },
      ansicht.karte && ansicht.eigeneEingabe === null ? h('button', {class:'zusatz', onclick:()=>zuKarte(ansicht.karte-1)}, t('Zurück')) : null,
      ...(demo ? [] : ansicht.eigeneEingabe === null ? zusaetze(wahl) : [eigenesFeld(ansicht.eigeneEingabe)]),
      ansicht.hinweis ? h('span', { class: 'hinweis', role: 'alert' }, ansicht.hinweis) : null,
      ansicht.eigeneEingabe !== null ? null : vergleichenAktiv
        ? h('button', {class:'bestaetigen', disabled: fixiert === null ? '' : null, onclick:()=> {
          if (fixiert !== null) waehlen({option:fixiert});
        }}, fixiert === null ? t('Erst ansehen, dann wählen') : t('Antwort wählen'))
        : runde.entscheidungen.every(x => x.id === e.id || ansicht.gewaehlt.has(x.id))
          ? h('span',{class:'sendet'},t('Auswahl sendet die Runde')) : null,
      h('span',{class:'folge'}),
      h('nav', { class: 'punkte', 'aria-label': t('Fragen dieser Runde') }, ...punkte(runde)),
    ),
  );
}

/** „Eigene Antwort“ und „Später“; eine gegebene eigene Antwort steht daneben. @param {Wahl | undefined} wahl */
function zusaetze(wahl) {
  const eigene = wahl && 'eigeneAntwort' in wahl ? wahl.eigeneAntwort : null;
  return [
    h(
      'button',
      {
        class: 'zusatz',
        'aria-pressed': String(eigene !== null),
        onclick: () => {
          selbstBedient();
          fixiert = null;
          ansicht.vorschau = null;
          const frage = ansicht.runde?.entscheidungen[ansicht.karte];
          ansicht.eigeneEingabe = (frage && freitext.get(frage)) ?? eigene ?? '';
          if (frage) freitext.delete(frage);
          zeichnen();
        },
      },
      t('Eigene Antwort'),
    ),
    eigene !== null ? h('span', { class: 'eigene-text', title: eigene }, `„${eigene}“`) : null,
    h(
      'button',
      { class: 'zusatz', 'aria-pressed': String(wahl !== undefined && 'spaeter' in wahl), onclick: () => waehlen({ spaeter: true }) },
      t('Später'),
    ),
  ];
}

/** Das Feld für eine eigene Antwort: Enter übernimmt, Escape bricht ab. @param {string} text */
function eigenesFeld(text) {
  const abbrechen = () => {
    ansicht.eigeneEingabe = null;
    zeichnen();
  };
  const feld = h('input', {
    type: 'text',
    'aria-label': t('Eigene Antwort'),
    placeholder: t('Deine Antwort'),
    oninput: (ereignis) => (ansicht.eigeneEingabe = /** @type {HTMLInputElement} */ (ereignis.target).value),
    onkeydown: (ereignis) => {
      const { key: taste, isComposing } = /** @type {KeyboardEvent} */ (ereignis);
      if (isComposing) return; // Enter schließt hier nur ein zusammengesetztes Schriftzeichen ab
      if (taste === 'Enter') eigeneUebernehmen();
      else if (taste === 'Escape') abbrechen();
      else return;
      ereignis.preventDefault();
    },
  });
  /** @type {HTMLInputElement} */ (feld).value = text;
  return h(
    'div',
    { class: 'eigene' },
    feld,
    h('button', { class: 'zusatz', onclick: eigeneUebernehmen }, t('Übernehmen')),
    h('button', { class: 'zusatz', onclick: abbrechen }, t('Abbrechen')),
  );
}

/** Ein Punkt je Frage der Runde: beantwortet, zurückgestellt oder offen; ein Klick springt hin. @param {Rundendaten} runde */
function punkte(runde) {
  return runde.entscheidungen.map((x, i) => {
    const wahl = ansicht.gewaehlt.get(x.id);
    const stand = wahl === undefined ? null : 'spaeter' in wahl ? 'zurückgestellt' : 'beantwortet';
    return h('button', {
      class: stand === null ? 'punkt' : stand === 'beantwortet' ? 'punkt beantwortet' : 'punkt zurueckgestellt',
      'aria-label': stand === null ? x.kurz : `${x.kurz}, ${t(stand)}`,
      title: x.kurz,
      'aria-current': i === ansicht.karte ? 'step' : null,
      onclick: () => zuKarte(i),
    });
  });
}



/** @param {string} key */
function ausprobieren(key) {
  if (!vergleichenAktiv) return waehlen({option:key});
  if (ansicht.eigeneEingabe !== null) {
    const frage = ansicht.runde?.entscheidungen[ansicht.karte];
    if (frage) freitext.set(frage, ansicht.eigeneEingabe);
    ansicht.eigeneEingabe = null;
    zeichnen();
  }
  clearTimeout(weiterNach);
  fixiert = key;
  vorschauZeigen(key);
  for (const el of dock.querySelectorAll('button[data-option]')) {
    const active = el.getAttribute('data-option') === key;
    el.setAttribute('data-testwahl', String(active));
    el.setAttribute('aria-pressed', String(active));
  }
  folgeAnzeigen();
  const apply = /** @type {HTMLButtonElement | null} */ (dock.querySelector('.bestaetigen'));
  if (apply) {
    apply.disabled = false;
    apply.textContent = t('Antwort wählen');
    apply.setAttribute('aria-label', apply.textContent + ' · ' + (sichtbareEntscheidung()?.optionen.find(o => o.key === key)?.name ?? ''));
  }
}

// The sample has no server, user data or network requests. Reuse the studio renderer and option engine.
function branch(){
  const selected=ansicht.gewaehlt.get(scene==='repair'?'booking':scene==='fit'?'start':'invite');
  return selected&&'option' in selected&&selected.option==='b';
}
function ladeDemo() {
  document.body.dataset.scene=scene;
  const data = JSON.parse(demo?.textContent ?? '{}')[scene][document.documentElement.lang][branch()?1:0];
  for(const id of ansicht.gewaehlt.keys())if(!data.runde.entscheidungen.some(/** @param {Entscheidung} e */e=>e.id===id))ansicht.gewaehlt.delete(id);
  ansicht.karte=Math.min(data.runde.entscheidungen.length-1,ansicht.karte);
  const pinned = fixiert;
  zustandUebernehmen(data);
  if (pinned !== null) ausprobieren(pinned);
}

/** @param {Rundendaten} runde */
function ergebnisZeigen(runde) {
  const en = document.documentElement.lang === 'en';
  const actions = runde.entscheidungen.map((e,i) => {
    const wahl = ansicht.gewaehlt.get(e.id);
    const antwort = e.optionen.find(o => wahl && 'option' in wahl && o.key === wahl.option);
    return h('button', {class:'edit-answer',onclick:()=>zuKarte(i)}, e.kurz+' · '+antwort?.name);
  });
  dock.replaceChildren(h('div',{class:'karte'},
    h('h2',{class:'frage'}, scene==='repair'?(en ? 'Your booking flow' : 'Dein Buchungsablauf'):ansicht.vorhaben+lang(' · Ergebnis',' · Result')),
    h('div',{class:'summary'},...actions),
    h('div',{class:'karte-fuss'},
      h('button',{class:'zusatz',onclick:()=>{undo.push(snapshot());redo.length=0;ansicht.gewaehlt.clear();zuKarte(0);}},en?'Start over':'Neu starten'),
      h('button',{class:'bestaetigen',onclick:()=>window.print()}, en?'Print or save PDF':'Drucken oder PDF sichern'),
      h('a',{href:'https://github.com/Alexispap/grill-studio-skill#readme'},en?'Get Grill Studio':'Grill Studio installieren')
    )));
}

function folgeAnzeigen() {
  const box = dock.querySelector('.folge');
  const frage = sichtbareEntscheidung();
  const key = aktiveVorschau()?.option;
  if (!box || !frage) return;
  const option = frage.optionen.find(o => o.key === key);
  // Only surface consequences actually supplied by the agent. Never invent a diff.
  const zeilen = option?.aenderung?.steckbrief ?? ansicht.skizze?.entwurf.steckbrief.filter(z => z.entscheidung === frage.id);
  const text = !key ? '' : !zeigbar(frage, key) ? t('Kommt in der nächsten Runde')
    : zeilen?.[0]?.text ?? option?.name ?? '';
  const deps=key?impact(frage,key):'';
  if(key && !conflict(frage.id,key) && ansicht.hinweis){
    const hint=dock.querySelector('.hinweis');
    if(hint && ansicht.runde?.entscheidungen.some(q=>q.optionen.some(o=>o.konflikte?.some(c=>c.grund===ansicht.hinweis)))){
      hint.remove();ansicht.hinweis='';
    }
  }
  box.textContent = (key && conflict(frage.id,key)) || [text,deps?lang('Prüfen · ','Review · ')+deps:''].filter(Boolean).join(' · ');
  box.setAttribute('title',box.textContent);
}

if (demo) ladeDemo();
else if (eingebettet) zustandUebernehmen(JSON.parse(eingebettet.textContent ?? ''));
else zeichnen();

/** @param {Entscheidung} e @param {Entscheidung['optionen'][number]} o */
function previewLabel(e,o){
  const plan=ansicht.skizze?.entwurf;
  if(!plan)return null;
  // Prefer a changed field over an unchanged control belonging to the same decision.
  const key=imEntwurf(e);
  const changes=o.key===key ? e.optionen.flatMap(x=>x.aenderung?.geaendert??[]) : o.aenderung?.geaendert??[];
  const candidate=o.key===key?plan:entwurfMit(plan,[{entscheidung:e,option:o.key}]);
  const components=new Map([...alle(candidate.bausteine)].map(({baustein:b})=>[b.id,b]));
  const ids=new Set([...changes.map(x=>x.id),...(o.aenderung?.neu??[]).map(x=>x.id)]);
  if(o.key===key && !ids.size)for(const b of components.values())if(b.entscheidung===e.id)ids.add(b.id);
  for(const id of ids){
    const b=components.get(id);
    if(b && typeof b.text==='string' && b.text!==o.name && b.text.length<48)
      return h('span',{class:'sample-value','aria-hidden':'true'},b.text);
  }
  return null;
}
