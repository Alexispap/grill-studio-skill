// Was die Seite aus dem Feld `entwurf` der Rundendaten zeichnet: Produktskizze und Steckbrief der letzten Runde, dazu
// welche Entscheidungen schon in Tusche stehen und welche eigenen Antworten noch nicht eingezeichnet sind. Abgeleitet
// aus dem Stand des Vorhabens und der laufenden Runde; weil die Rundendaten im gespeicherten Stand liegen, ist alles
// beim Fortsetzen von selbst wieder da.
import { entwurfMit, zeigbar, type GewaehlteOption } from '../seite/aenderung.js';
import { istBaumform } from '../seite/bausteine.js';
import type { Antwort, EigeneAntwort, Entwurf } from './rundendaten.js';
import type { Skizze } from './seite.js';
import { gestellteRunden, type Laufend, type Stand } from './stand.js';

/**
 * Eine beantwortete Entscheidung steht in Tusche, sobald die Skizze ihre Antwort zeigt: eine Option sofort nach dem
 * Abschicken, die Empfehlung so, wie der Entwurf sie zeigt, jede andere mit ihrer Änderung am Entwurf; eine eigene
 * Antwort (oder eine Option ohne Änderung aus einem älteren Stand) zeichnet erst die nächste Runde ein. Bis dahin meldet
 * `eigeneAntworten` den Text der eigenen Antwort für den Steckbrief. „Später“ beantwortet nichts. Kommt eine
 * Entscheidung wieder als Fragekarte oder wird sie wieder geöffnet, steht sie in Bleistift, bis sie neu beantwortet ist;
 * was `zuPruefen` nennt, steht nicht in Tusche, sondern in Ocker. Fehlt, solange keine Runde einen Entwurf geliefert hat.
 * Ein Entwurf aus einer älteren Fassung (Bausteine mit Koordinaten statt als Baum) lässt sich nicht mehr zeichnen: Dann
 * trägt die Skizze `alteFassung` und keine Bausteine, bis eine Runde sie neu liefert; Steckbrief und Tusche gelten weiter.
 */
export function skizzeAus(stand: Stand, laufend: Laufend | undefined, zuPruefen: ReadonlySet<string>): Skizze | undefined {
  let entwurf: Entwurf | undefined;
  /** Die Optionen, die der Entwurf der letzten Runde noch nicht zeigt, weil sie erst danach gewählt wurden. */
  let nochNichtImEntwurf: GewaehlteOption[] = [];
  /** Beantwortete Entscheidungen → die Antwort, solange sie nicht eingezeichnet ist; `null`, sobald sie es ist. */
  const nochNichtEingezeichnet = new Map<string, Antwort | null>();
  for (const { daten, antworten, wiedergeoeffnet } of gestellteRunden(stand, laufend)) {
    // Ein geladener Stand kann Runden ohne Entwurf enthalten (ältere Datei).
    if (daten.entwurf) {
      entwurf = daten.entwurf;
      nochNichtImEntwurf = [];
    }
    for (const id of nochNichtEingezeichnet.keys()) nochNichtEingezeichnet.set(id, null);
    for (const a of antworten) {
      if ('spaeter' in a) {
        nochNichtEingezeichnet.delete(a.entscheidung);
        continue;
      }
      const entscheidung = daten.entscheidungen.find((e) => e.id === a.entscheidung);
      if ('option' in a && entscheidung && zeigbar(entscheidung, a.option)) {
        nochNichtEingezeichnet.set(a.entscheidung, null);
        nochNichtImEntwurf.push({ entscheidung, option: a.option });
      } else nochNichtEingezeichnet.set(a.entscheidung, a);
    }
    for (const id of wiedergeoeffnet) nochNichtEingezeichnet.delete(id);
  }
  if (!entwurf) return undefined;
  const gefragt = new Set(laufend?.daten.entscheidungen.map((e) => e.id));
  const inTusche = [...nochNichtEingezeichnet].filter(([id, a]) => a === null && !gefragt.has(id) && !zuPruefen.has(id)).map(([id]) => id);
  const eigeneAntworten = [...nochNichtEingezeichnet.values()].filter((a): a is EigeneAntwort => a !== null && 'eigeneAntwort' in a);
  // Ein Entwurf aus einer älteren Datei kann ohne Steckbrief oder ohne Bausteine sein.
  const alteFassung = !istBaumform(entwurf.bausteine ?? []);
  const lesbar = { ...entwurf, bausteine: alteFassung ? [] : (entwurf.bausteine ?? []), steckbrief: entwurf.steckbrief ?? [] };
  const aufgeloest = entwurfMit(lesbar, alteFassung ? nochNichtImEntwurf.map(nurSteckbrief) : nochNichtImEntwurf);
  return { entwurf: aufgeloest, inTusche, eigeneAntworten, ...(alteFassung && { alteFassung }) };
}

/** Dieselbe gewählte Option, aber ohne ihre Änderungen an Bausteinen: Zu einer veralteten Skizze passen sie nicht. */
function nurSteckbrief({ entscheidung, option }: GewaehlteOption): GewaehlteOption {
  const optionen = entscheidung.optionen.map((o) => {
    if (!o.aenderung) return o;
    const { neu: _neu, geaendert: _geaendert, entfernt: _entfernt, ...rest } = o.aenderung;
    return { ...o, aenderung: rest };
  });
  return { entscheidung: { ...entscheidung, optionen }, option };
}
