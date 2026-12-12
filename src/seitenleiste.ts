// Was die Seitenleiste außer den Steckbrief-Zeilen zeigt: die Offenen Fragen im Steckbrief und die Begriffe und ADRs,
// die im Grilling bisher entstanden sind. Abgeleitet aus dem Stand des Vorhabens und der laufenden Runde; weil Antworten
// und `neu` in den gespeicherten Runden liegen, ist alles beim Fortsetzen von selbst wieder da.
import type { Adr, Begriff } from './rundendaten.js';
import { gestellteRunden, type Laufend, type Stand } from './stand.js';

/** Eine zweimal zurückgestellte Entscheidung und die Frage, mit der sie zuletzt gestellt wurde. */
export type OffeneFrage = { entscheidung: string; frage: string };

/** Die Offenen Fragen (IDs ihrer Entscheidungen), jede mit der Frage, mit der ihre Entscheidung zuletzt gestellt wurde. */
export function offeneFragenAus(stand: Stand, offeneFragen: string[]): OffeneFrage[] {
  const fragen = new Map<string, string>();
  for (const { daten } of stand.runden) for (const e of daten.entscheidungen) fragen.set(e.id, e.frage);
  return offeneFragen.map((entscheidung) => ({ entscheidung, frage: fragen.get(entscheidung) ?? entscheidung }));
}

/**
 * Alle Begriffe und ADRs aus `neu`, in der Reihenfolge ihres ersten Erscheinens. Bringt eine spätere Runde einen
 * Begriff mit demselben Namen oder einen ADR mit derselben Nummer, ersetzt er den früheren an dessen Platz.
 */
export function begriffeUndAdrs(stand: Stand, laufend: Laufend | undefined): { begriffe: Begriff[]; adrs: Adr[] } {
  const begriffe = new Map<string, Begriff>();
  const adrs = new Map<string, Adr>();
  for (const { daten } of gestellteRunden(stand, laufend)) {
    for (const b of daten.neu?.begriffe ?? []) begriffe.set(b.name, b);
    for (const a of daten.neu?.adrs ?? []) adrs.set(a.nummer, a);
  }
  return { begriffe: [...begriffe.values()], adrs: [...adrs.values()] };
}
