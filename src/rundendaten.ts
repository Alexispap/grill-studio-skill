// Datenform zwischen Claude, Studio-Server und Seite (Spec #1, „Rundendaten und Rundenergebnis“): Fragekarten mit der
// Änderung je Option und, bei Zu prüfen, der alten Antwort; der Entscheidungsbaum für die Gliederung, der Entwurf als
// Bäume aus Bausteinen (src/bausteine.ts) und Steckbrief-Zeilen, dazu die Gestaltung (src/gestaltung.ts), neue Begriffe
// und ADRs, die Abschluss-Markierung.
import { z } from 'zod';
import { bausteineMit, entwurfMit, imEntwurf } from '../seite/aenderung.js';
import { alle, blattVon, entscheidungenAn, mitKennungen, ohnePlatz, textteile } from '../seite/bausteine.js';
import { ASPEKTE, fensterDerScreens } from '../seite/gestaltungswerte.js';
import { bausteinProbleme, passtUnter, wurzelbausteine, type Baustein, type BausteinEingabe, type Platz } from './bausteine.js';
import { gestaltungSchema, gestaltungsaenderungSchema } from './gestaltung.js';

export type { Baustein, BausteinEingabe, Bausteintyp, Platz, Textteil } from './bausteine.js';

const doppelt = (werte: string[]) => new Set(werte).size !== werte.length;
const doppelte = (werte: string[]) => [...new Set(werte.filter((wert, i) => werte.indexOf(wert) !== i))];

const blatt = z
  .enum(['screens', 'architektur', 'gestaltung'])
  .describe('Blatt der Produktskizze; gestaltung zeigt ein Fenster des Blatts screens gestaltet und braucht entwurf.gestaltung');

/** Alle Kennungen eines Baums: die der Bausteine und die der Satzteile mit Entscheidung. */
function kennungen(baum: Baustein[]): string[] {
  const ids: string[] = [];
  for (const { baustein } of alle(baum)) {
    ids.push(baustein.id);
    for (const teil of textteile(baustein.text)) if (typeof teil !== 'string' && teil.id) ids.push(teil.id);
  }
  return ids;
}

/** Die Offenen Fragen leitet das Studio aus den Antworten ab und zeigt sie als eigenen Abschnitt des Steckbriefs. */
const OFFENE_FRAGEN = 'Offene Fragen';

const steckbriefZeile = z.object({
  abschnitt: z
    .string()
    .trim()
    .min(1)
    .refine((a) => a.toLowerCase() !== OFFENE_FRAGEN.toLowerCase(), `„${OFFENE_FRAGEN}“ ergänzt das Studio selbst`)
    .describe('Abschnitt des Steckbriefs, z. B. Problem, Nutzer:in, Kernablauf, Umfang, Nicht-Ziele, Offene Risiken'),
  text: z.string().trim().min(1).describe('Ein Satz des Steckbriefs'),
  entscheidung: z
    .string()
    .optional()
    .describe('ID der Entscheidung, die diese Zeile geformt hat; ohne steht die Zeile fest in Tusche'),
});

// Declarative only. No user-supplied scripts, markup, routes or external actions.
const satz = z.string().trim().min(1).max(500);
const testschritt = z.object({
  aktion: satz, ergebnis: satz, fenster: satz.optional(), ziel: satz.optional(),
  sonderfaelle: z.array(z.object({ fall: satz, ergebnis: satz, ziel: satz.optional() })).max(6).optional(),
});
const entwurf = z
  .object({
    testlauf: z.array(testschritt.extend({entscheidung: satz.optional()})).max(32).optional()
      .describe('Ablauf zum Durchspielen. Je Entscheidung maximal ein ersetzbarer Schritt. Sonderfälle wie leer, offline, belegt oder verweigert.'),
    uebergabe: z.object({
      anforderungen: z.array(satz).max(80), datenmodell: z.array(satz).max(80), abnahme: z.array(satz).max(80),
    }).optional().describe('Nur in der Abschlussrunde. Bestätigte Anforderungen, Daten mit Beziehungen und prüfbare Wenn-dann-Kriterien ohne Rohantworten.'),
    blaetter: z.array(blatt).min(1).describe('Die Blätter, die zum Vorhaben passen, in der Reihenfolge der Tabs'),
    bausteine: wurzelbausteine.describe(
      'Die ganze Produktskizze als Bäume aus Bausteinen, ohne Positionen und Maße (die Seite ordnet an), aufgelöst mit den Antworten und ' +
        'für Offenes mit den Empfehlungen. Oben stehen nur schritt (Blatt screens: ein Schritt der Nutzerreise mit titel, text und seinem ' +
        'Fenster in kinder) sowie stufe und region (Blatt architektur: der Weg der Daten als Zeitleiste). Alle Typen und Felder: Skill, „Bausteine“',
    ),
    steckbrief: z
      .array(steckbriefZeile)
      .describe('Der ganze Steckbrief Zeile für Zeile, aufgelöst wie die Bausteine; die Abschnitte in der Reihenfolge der ersten Zeile'),
    gestaltung: gestaltungSchema.optional(),
  })
  .superRefine((e, ctx) => {
    const fenster=new Set(fensterDerScreens(e.bausteine).map(x=>x.fenster.id));
    for (const step of e.testlauf??[]) for(const id of [step.fenster,step.ziel,...(step.sonderfaelle??[]).map(f=>f.ziel)]){
      if(id&&!fenster.has(id))ctx.addIssue({code:'custom',path:['testlauf'],message:'Unbekanntes Fenster '+id});
    }
    if (doppelt((e.testlauf ?? []).flatMap(s => s.entscheidung ? [s.entscheidung] : [])))
      ctx.addIssue({code:'custom',path:['testlauf'],message:'Doppelte Entscheidung im Testlauf'});
    if (doppelt(e.blaetter)) ctx.addIssue({ code: 'custom', path: ['blaetter'], message: 'Blätter sind doppelt genannt' });
    gestaltungPruefen(e, ctx);
    const mehrfach = doppelte(kennungen(e.bausteine));
    if (mehrfach.length) {
      ctx.addIssue({ code: 'custom', path: ['bausteine'], message: `Baustein-IDs sind nicht eindeutig: ${mehrfach.join(', ')}` });
    }
    for (const b of e.bausteine) {
      const seins = blattVon(b);
      if (seins && !e.blaetter.includes(seins)) {
        ctx.addIssue({ code: 'custom', path: ['bausteine'], message: `Baustein ${b.id} (${b.typ}): Blatt „${seins}“ fehlt in blaetter` });
      }
    }
  });

/**
 * Das Blatt Gestaltung und die Gestaltungswerte gehören zusammen, und beides gibt es nur für ein Vorhaben mit Oberfläche
 * (Blatt Screens). Das gezeigte Fenster ist eines der Fenster dort.
 */
function gestaltungPruefen(e: { blaetter: string[]; bausteine: Baustein[]; gestaltung?: { fenster?: string | undefined } | undefined }, ctx: z.RefinementCtx) {
  const melden = (path: string[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const blattDa = e.blaetter.includes('gestaltung');
  if (blattDa && !e.blaetter.includes('screens')) {
    melden(['blaetter'], 'Blatt „gestaltung“ gibt es nur zusammen mit Blatt „screens“: Ein Vorhaben ohne Oberfläche hat keine Gestaltung');
  }
  if (blattDa && !e.gestaltung) melden(['gestaltung'], 'Blatt „gestaltung“ braucht entwurf.gestaltung mit allen sieben Gestaltungswerten');
  if (!blattDa && e.gestaltung) melden(['blaetter'], 'entwurf.gestaltung braucht das Blatt „gestaltung“ in blaetter');
  const fenster = e.gestaltung?.fenster;
  if (fenster === undefined) return;
  const vorhanden = fensterDerScreens(e.bausteine).map((x) => x.fenster.id);
  if (!vorhanden.includes(fenster)) {
    melden(['gestaltung', 'fenster'], `Gestaltung: fenster „${fenster}“ ist kein Fenster des Blatts Screens. Dort stehen: ${vorhanden.join(', ') || 'keine'}`);
  }
}

/** Die Bausteine, die mit einer Option dazukommen (`mitPlatz`) oder sich ändern: jeder selbst mit id. */
const bausteineEinerAenderung = (mitPlatz: boolean) =>
  z
    .array(
      z.looseObject({
        typ: z.string(),
        id: z.string().describe('Eigene Kennung; die nächste Runde führt den Baustein mit ihr weiter'),
        ...(mitPlatz && {
          in: z.string().optional().describe('id des Bausteins, unter dem er hängt; fehlt bei einem neuen schritt, einer neuen stufe oder region'),
          vor: z.string().optional().describe('id des Geschwisters, vor dem er steht'),
          nach: z.string().optional().describe('id des Geschwisters, nach dem er steht; ohne vor und nach steht er am Ende'),
        }),
      }),
    )
    .transform((eingabe, ctx): (Baustein & Platz)[] => {
      const ergebnis: (Baustein & Platz)[] = [];
      let fehler = false;
      for (const eintrag of eingabe as (BausteinEingabe & Platz)[]) {
        // Ein geänderter Baustein hat keinen Platz; nennt er trotzdem einen, meldet ihn die Prüfung als unbekanntes Feld.
        const { baustein, platz } = mitPlatz ? ohnePlatz(eintrag) : { baustein: eintrag, platz: {} };
        const probleme = bausteinProbleme(baustein, undefined, { kinderBleiben: !mitPlatz });
        for (const message of probleme) ctx.issues.push({ code: 'custom', message, input: eingabe });
        if (probleme.length) fehler = true;
        else ergebnis.push({ ...(mitKennungen([baustein])[0] as Baustein), ...platz });
      }
      return fehler ? z.NEVER : ergebnis;
    });

const aenderung = z
  .object({
    neu: bausteineEinerAenderung(true)
      .optional()
      .describe(
        'Bausteine, die mit dieser Option dazukommen, je mit id und Platz: in (id des Elternteils), dazu vor oder nach (id eines Geschwisters). ' +
          'Ohne entscheidung gehören sie zur Entscheidung dieser Option',
      ),
    geaendert: bausteineEinerAenderung(false)
      .optional()
      .describe(
        'Bausteine des Entwurfs, die mit dieser Option anders aussehen: mit derselben id und allen ihren Feldern. Ohne kinder behalten sie ' +
          'ihre bisherigen Kinder, ohne entscheidung ihre bisherige',
      ),
    entfernt: z
      .array(z.string())
      .optional()
      .describe('IDs der Bausteine des Entwurfs, die mit dieser Option wegfallen, samt allem, was unter ihnen hängt'),
    gegenstandslos: z
      .array(z.string())
      .optional()
      .describe('IDs der Entscheidungen, die mit dieser Option gegenstandslos werden: Ihre Bausteine und Steckbrief-Zeilen fallen weg'),
    steckbrief: z
      .array(steckbriefZeile)
      .describe(
        'Alle Steckbrief-Zeilen der Entscheidung, wie sie mit dieser Option lauten; sie ersetzen deren Zeilen im Entwurf. ' +
          'Eine Zeile ohne entscheidung gehört zu dieser Entscheidung; nennt sie eine andere, ersetzt sie auch deren Zeilen',
      ),
    gestaltung: gestaltungsaenderungSchema.optional(),
  })
  .describe('Was sich mit dieser Option gegenüber dem Entwurf ändert; für Vorschau und sofortiges Nachziehen');

const option = z.object({
  key: z.string().min(1).describe('Kurzer Schlüssel der Option, eindeutig innerhalb der Entscheidung'),
  probe: testschritt.optional().describe('Ersetzt im Testlauf den Schritt dieser Entscheidung'),
  abwaegung: satz.optional().describe('Konkreter Vorteil und Preis dieser Wahl'),
  konflikte: z.array(z.object({entscheidung:satz, option:satz, grund:satz})).max(12).optional()
    .describe('Unvereinbare Wahl derselben Runde mit Begründung und Lösung'),
  name: z.string().min(1).describe('Nur der Name der Option, ohne Erklärung'),
  aenderung: aenderung
    .optional()
    .describe(
      'Bei jeder Option außer der, die der Entwurf zeigt: was sich mit ihr gegenüber dem Entwurf ändert. Der Entwurf zeigt die Empfehlung, ' +
        'bei Zu prüfen die vormarkierte alte Antwort; diese eine Option hat keine',
    ),
});

const entscheidung = z
  .object({
    id: z.string().min(1).describe('Eindeutige Kennung der Entscheidung, über alle Runden gleich'),
    kurz: z.string().min(1).describe('Kurzname, zwei bis drei Wörter'),
    frage: z.string().min(1).describe('Die Frage der Fragekarte'),
    voraussetzungen: z.array(z.string()).describe('IDs der Entscheidungen, von denen diese abhängt'),
    optionen: z.array(option).min(2).max(4).describe('2–4 Optionen'),
    empfehlung: z.string().describe('key der empfohlenen Option'),
    vormarkiert: z
      .string()
      .optional()
      .describe(
        'Nur bei Zu prüfen: key der alten Antwort. Die Fragekarte markiert sie statt der Empfehlung vor, und der Entwurf zeigt sie: ' +
          'Sie hat dann keine aenderung, die Empfehlung braucht eine',
      ),
    mehr: z.string().describe('Hintergrund zur Frage und Begründung der Empfehlung'),
    blatt: blatt.describe('Blatt der Produktskizze, das beim Fokus auf die Fragekarte erscheint'),
  })
  .superRefine((e, ctx) => {
    const keys = e.optionen.map((o) => o.key);
    if (doppelt(keys)) {
      ctx.addIssue({ code: 'custom', path: ['optionen'], message: `Entscheidung ${e.id}: Option-Keys sind nicht eindeutig` });
    }
    const keineOption = (key: string) => `„${key}“ ist keine ihrer Optionen (${keys.join(', ')})`;
    if (!keys.includes(e.empfehlung)) {
      ctx.addIssue({ code: 'custom', path: ['empfehlung'], message: `Entscheidung ${e.id}: Empfehlung ${keineOption(e.empfehlung)}` });
    }
    if (e.vormarkiert !== undefined && !keys.includes(e.vormarkiert)) {
      ctx.addIssue({ code: 'custom', path: ['vormarkiert'], message: `Entscheidung ${e.id}: vormarkiert ${keineOption(e.vormarkiert)}` });
    }
    const welche = e.vormarkiert === undefined ? 'Die Empfehlung' : 'Die vormarkierte alte Antwort';
    for (const o of e.optionen) {
      if (o.key === imEntwurf(e) && o.aenderung) {
        ctx.addIssue({ code: 'custom', path: ['optionen'], message: `Entscheidung ${e.id}, Option ${o.key}: ${welche} zeigt der Entwurf schon, sie hat keine aenderung` });
      } else if (o.key !== imEntwurf(e) && !o.aenderung) {
        ctx.addIssue({
          code: 'custom',
          path: ['optionen'],
          message: `Entscheidung ${e.id}, Option ${o.key}: aenderung fehlt; jede Option außer der, die der Entwurf zeigt (Empfehlung oder vormarkiert), braucht ihre Änderung gegenüber dem Entwurf`,
        });
      }
    }
  });

const begriff = z.object({
  name: z.string().trim().min(1).describe('Der Begriff, wie er in GLOSSARY.md steht'),
  definition: z.string().trim().min(1).describe('Seine Definition in einem Satz'),
});

const adr = z.object({
  nummer: z.string().trim().min(1).describe('Nummer des ADRs, wie im Dateinamen, z. B. „0004“'),
  titel: z.string().trim().min(1).describe('Titel des ADRs'),
});

const neu = z
  .object({
    begriffe: z.array(begriff).optional().describe('Neue oder geschärfte Begriffe; ein bekannter Name ersetzt den früheren'),
    adrs: z.array(adr).optional().describe('Neue oder geänderte ADRs; eine bekannte Nummer ersetzt den früheren'),
  })
  .describe('Was domain-modeling seit der letzten Runde festgehalten hat; fehlt, wenn nichts dazukam');

const baumEintrag = z.object({
  id: z.string().min(1).describe('ID der Entscheidung, über alle Runden gleich'),
  kurz: z.string().min(1).describe('Kurzname, zwei bis drei Wörter'),
  voraussetzungen: z.array(z.string()).describe('IDs der Entscheidungen, von denen sie abhängt'),
  aktiv: z
    .boolean()
    .describe('false, wenn eine Antwort die Entscheidung gegenstandslos gemacht hat: Sie verschwindet dann samt ihren Teilen'),
});

const baum = z
  .array(baumEintrag)
  .describe(
    'Der ganze Entscheidungsbaum für die Gliederung, jede Runde vollständig: alle bisher bekannten Entscheidungen, entschiedene, gestellte und noch offene',
  );

export const rundendatenSchema = z
  .object({
    runde: z.number().int().positive().describe('Nummer der Runde, beginnend bei 1'),
    entscheidungen: z.array(entscheidung).describe('Die Frontier dieser Runde; leer nur in der Abschluss-Runde'),
    baum: baum.optional(),
    entwurf: entwurf.describe('Die Produktskizze als Bäume aus Bausteinen, nie als fertiges SVG und ohne Koordinaten, und der Steckbrief als Zeilen'),
    neu: neu.optional(),
    abschluss: z
      .literal(true)
      .optional()
      .describe('true, sobald die Frontier leer ist: ohne entscheidungen; die Seite zeigt den Blueprint und „Passt so“'),
  })
  .superRefine((r, ctx) => {
    if (r.abschluss && r.entscheidungen.length) {
      ctx.addIssue({ code: 'custom', path: ['entscheidungen'], message: 'Die Abschluss-Runde hat keine Entscheidungen' });
    }
    if (!r.abschluss && !r.entscheidungen.length) {
      ctx.addIssue({ code: 'custom', path: ['entscheidungen'], message: 'Eine Runde braucht Entscheidungen; ist die Frontier leer, abschluss: true setzen' });
    }
    if (doppelt(r.entscheidungen.map((e) => e.id))) {
      ctx.addIssue({ code: 'custom', path: ['entscheidungen'], message: 'Entscheidungs-IDs sind nicht eindeutig' });
    }
    if (!r.abschluss && r.entwurf.uebergabe) ctx.addIssue({code:'custom',path:['entwurf','uebergabe'],message:'Übergabe nur in der Abschlussrunde'});
    const schritte = new Set(r.entwurf.testlauf?.map(s => s.entscheidung));
    for (const e of r.entscheidungen) for (const o of e.optionen) {
      if(o.probe && !schritte.has(e.id)) ctx.addIssue({code:'custom',path:['entscheidungen'],message:'Testschritt fehlt für '+e.id});
      for (const c of o.konflikte ?? []) {
        const ziel=r.entscheidungen.find(f=>f.id===c.entscheidung);
        if(!ziel || ziel===e || !ziel.optionen.some(x=>x.key===c.option)) ctx.addIssue({code:'custom',path:['entscheidungen'],message:'Ungültiges Konfliktziel bei '+e.id});
      }
    }
    if (r.baum) baumPruefen(r.baum, r.entscheidungen, ctx);
    const bekannt = r.baum && new Set(r.baum.map((e) => e.id));
    /** Mit Entscheidungsbaum: Jeder Teil nennt eine Entscheidung daraus, sonst bliebe er ohne Namen am Rand. */
    const entscheidungenPruefen = (baum: Baustein[], path: string[], wo = '') => {
      if (!bekannt) return;
      for (const { baustein } of alle(baum)) {
        for (const id of entscheidungenAn(baustein)) {
          if (!bekannt.has(id)) ctx.addIssue({ code: 'custom', path, message: `${wo}Baustein ${baustein.id} nennt Entscheidung ${id}, die im baum fehlt` });
        }
      }
    };
    entscheidungenPruefen(r.entwurf.bausteine, ['entwurf', 'bausteine']);
    for (const aspekt of ASPEKTE) {
      const id = r.entwurf.gestaltung?.[aspekt].entscheidung;
      if (bekannt && id !== undefined && !bekannt.has(id)) {
        ctx.addIssue({ code: 'custom', path: ['entwurf', 'gestaltung', aspekt], message: `Gestaltungswert ${aspekt} nennt Entscheidung ${id}, die im baum fehlt` });
      }
    }
    for (const e of r.entscheidungen) {
      if (!r.entwurf.blaetter.includes(e.blatt)) {
        ctx.addIssue({ code: 'custom', path: ['entscheidungen'], message: `Entscheidung ${e.id}: Blatt „${e.blatt}“ fehlt in entwurf.blaetter` });
      }
      for (const o of e.optionen) {
        if (o.aenderung?.gegenstandslos?.includes(e.id)) {
          ctx.addIssue({ code: 'custom', path: ['entscheidungen'], message: `Entscheidung ${e.id}, Option ${o.key}: Eine Option macht nicht ihre eigene Entscheidung gegenstandslos` });
        }
        if (o.aenderung?.gestaltung && !r.entwurf.gestaltung) {
          ctx.addIssue({ code: 'custom', path: ['entscheidungen'], message: `Entscheidung ${e.id}, Option ${o.key}: aenderung.gestaltung braucht entwurf.gestaltung` });
        }
        const probleme=aenderungsprobleme(r.entwurf, o.aenderung, e.id);
        for (const problem of probleme) {
          ctx.addIssue({ code: 'custom', path: ['entscheidungen'], message: `Entscheidung ${e.id}, Option ${o.key}: ${problem}` });
        }
        if (!probleme.length && o.probe) {
          const variante=entwurfMit(r.entwurf,[{entscheidung:e,option:o.key}]);
          const fenster=new Set(fensterDerScreens(variante.bausteine).map(x=>x.fenster.id));
          for (const id of [o.probe.fenster,o.probe.ziel,...(o.probe.sonderfaelle??[]).map(f=>f.ziel)]) {
            if(id&&!fenster.has(id))ctx.addIssue({code:'custom',path:['entscheidungen'],message: e.id+' / '+o.key+' – Unbekanntes Fenster '+id});
          }
        }
        entscheidungenPruefen([...(o.aenderung?.neu ?? []), ...(o.aenderung?.geaendert ?? [])], ['entscheidungen'], `Entscheidung ${e.id}, Option ${o.key}: `);
      }
    }
  });

/** Der Baum muss zur Runde passen: jede ID einmal, jede Entscheidung der Runde aktiv darin, nur bekannte Voraussetzungen. */
function baumPruefen(eintraege: BaumEintrag[], gestellt: Entscheidung[], ctx: z.RefinementCtx) {
  const melden = (message: string) => ctx.addIssue({ code: 'custom', path: ['baum'], message });
  const ids = eintraege.map((e) => e.id);
  const mehrfach = doppelte(ids);
  if (mehrfach.length) melden(`Doppelt im baum: ${mehrfach.join(', ')}`);
  for (const e of gestellt) {
    const eintrag = eintraege.find((x) => x.id === e.id);
    if (!eintrag) melden(`Entscheidung ${e.id} wird gestellt, fehlt aber im baum`);
    else if (!eintrag.aktiv) melden(`Entscheidung ${e.id} wird gestellt, steht im baum aber als gegenstandslos (aktiv: false)`);
  }
  for (const e of eintraege) {
    const unbekannt = e.voraussetzungen.filter((v) => !ids.includes(v));
    if (unbekannt.length) melden(`Entscheidung ${e.id} setzt ${unbekannt.join(', ')} voraus, das fehlt im baum`);
  }
}

/** Was an der Änderung einer Option der Entscheidung `id` nicht zum Entwurf passt, in Worten für Claude. */
function aenderungsprobleme(entwurf: Entwurf, a: Aenderung | undefined, id: string): string[] {
  if (!a) return [];
  const imEntwurf = new Map([...alle(entwurf.bausteine)].map((stelle) => [stelle.baustein.id, stelle]));
  const vergeben = new Set(kennungen(entwurf.bausteine));
  const neu = a.neu ?? [];
  const geaendert = a.geaendert ?? [];
  const entfernt = a.entfernt ?? [];
  /** Alles, was mit dieser Änderung wegfällt: die entfernten Bausteine samt dem, was unter ihnen hängt. */
  const faelltWeg = new Set(entfernt.flatMap((id) => kennungen([imEntwurf.get(id)?.baustein].filter((b) => b !== undefined))));
  const probleme: string[] = [];
  for (const b of neu) {
    if (imEntwurf.has(b.id)) {
      probleme.push(`neuer Baustein ${b.id} steht schon im Entwurf; gehört unter geaendert`);
      continue;
    }
    const schonDa = kennungen([b]).filter((id) => vergeben.has(id));
    if (schonDa.length) probleme.push(`neuer Baustein ${b.id}: ${schonDa.join(', ')} steht schon im Entwurf`);
    const eltern = b.in === undefined ? null : imEntwurf.get(b.in)?.baustein;
    if (eltern === undefined) {
      probleme.push(`neuer Baustein ${b.id}: in „${b.in}“ fehlt im Entwurf`);
      continue;
    }
    if (eltern && faelltWeg.has(eltern.id)) {
      probleme.push(`neuer Baustein ${b.id}: in „${eltern.id}“ fällt mit derselben Änderung weg`);
      continue;
    }
    const grund = passtUnter(eltern?.typ ?? null, b.typ);
    if (grund) probleme.push(`neuer Baustein ${b.id} (${b.typ}) ${grund}${eltern ? '' : '; darunter braucht er in'}`);
    const seins = eltern ? undefined : blattVon(b);
    if (seins && !entwurf.blaetter.includes(seins)) probleme.push(`Baustein ${b.id}: Blatt „${seins}“ fehlt in entwurf.blaetter`);
    const geschwister = eltern ? (eltern.kinder ?? []) : entwurf.bausteine;
    for (const [feld, id] of [['vor', b.vor], ['nach', b.nach]] as const) {
      if (id !== undefined && !geschwister.some((g) => g.id === id)) {
        probleme.push(`neuer Baustein ${b.id}: ${feld} „${id}“ steht nicht ${eltern ? `unter ${eltern.id}` : 'oben im Blatt'}`);
      }
    }
  }
  for (const b of geaendert) {
    const stelle = imEntwurf.get(b.id);
    if (!stelle) {
      probleme.push(`geänderter Baustein ${b.id} fehlt im Entwurf; gehört unter neu`);
      continue;
    }
    const grund = passtUnter(stelle.eltern?.typ ?? null, b.typ);
    if (grund) probleme.push(`geänderter Baustein ${b.id} (${b.typ}) ${grund}`);
    // Ohne eigene kinder behält er die bisherigen; die müssen unter seinen Typ passen.
    for (const kind of b.kinder === undefined ? (stelle.baustein.kinder ?? []) : []) {
      const unpassend = passtUnter(b.typ, kind.typ);
      if (unpassend) probleme.push(`geänderter Baustein ${b.id} (${b.typ}) behält seine kinder, aber ${kind.id} (${kind.typ}) ${unpassend}`);
    }
  }
  for (const id of entfernt) if (!imEntwurf.has(id)) probleme.push(`entfernter Baustein ${id} fehlt im Entwurf`);
  if (doppelt([...neu.map((b) => b.id), ...geaendert.map((b) => b.id), ...entfernt])) {
    probleme.push('ein Baustein steht mehrfach in neu, geaendert und entfernt');
  }
  if (probleme.length) return probleme;
  // Jede Option muss wieder einen gültigen Entwurf ergeben: keine doppelte Kennung, kein Baustein ohne das, was er braucht.
  const danach = bausteineMit(entwurf.bausteine, id, a);
  const mehrfach = doppelte(kennungen(danach));
  if (mehrfach.length) probleme.push(`Nach dieser Änderung sind Baustein-IDs nicht eindeutig: ${mehrfach.join(', ')}`);
  for (const problem of danach.flatMap((b) => bausteinProbleme(b, null))) probleme.push(`Nach dieser Änderung: ${problem}`);
  return probleme;
}

export type Rundendaten = z.infer<typeof rundendatenSchema>;
export type Entscheidung = Rundendaten['entscheidungen'][number];
export type Entwurf = Rundendaten['entwurf'];
export type Blatt = Entwurf['blaetter'][number];
export type SteckbriefZeile = Entwurf['steckbrief'][number];
export type BaumEintrag = z.infer<typeof baumEintrag>;
export type Aenderung = z.infer<typeof aenderung>;
export type { Gestaltung, Gestaltungsaenderung } from './gestaltung.js';
export type Begriff = z.infer<typeof begriff>;
export type Adr = z.infer<typeof adr>;

/** Eine Antwort je Entscheidung: eine ihrer Optionen, eine eigene Antwort als Freitext oder „Später“. */
const antwort = z.union([
  z.strictObject({ entscheidung: z.string(), option: z.string() }),
  z.strictObject({ entscheidung: z.string(), eigeneAntwort: z.string().trim().min(1) }),
  z.strictObject({ entscheidung: z.string(), spaeter: z.literal(true) }),
]);

/** Was die Seite beim Abschicken einer Runde meldet. */
export const abgabeSchema = z.object({
  runde: z.number().int(),
  antworten: z.array(antwort),
});

export type Abgabe = z.infer<typeof abgabeSchema>;
export type Antwort = z.infer<typeof antwort>;
export type EigeneAntwort = Extract<Antwort, { eigeneAntwort: string }>;

type OhneEntscheidung<T> = T extends unknown ? Omit<T, 'entscheidung'> : never;
/** Was auf einer Fragekarte gewählt ist: die Antwort ohne die Kennung ihrer Entscheidung. */
export type Wahl = OhneEntscheidung<Antwort>;

/** Was die Seite in der Abschluss-Runde meldet: „Passt so“ oder eine Entscheidung, die wieder geöffnet wird. */
export const passtSoSchema = z.object({ runde: z.number().int() });
export const wiederoeffnenSchema = z.object({ runde: z.number().int(), entscheidung: z.string().min(1) });

/**
 * Wie eine Runde endete: mit Antworten (auch eine Abschluss-Runde, in der eine Entscheidung wieder geöffnet wurde)
 * oder mit „Passt so“; dann nennt `dateien` blueprint.html und steckbrief.md, relativ zum Repo.
 */
export type Rundenergebnis =
  | {
      art: 'antworten';
      antworten: Antwort[];
      wiedergeoeffnet: string[];
      zuPruefen: string[];
      offeneFragen: string[];
    }
  | { art: 'passtSo'; dateien: string[] };

/**
 * Prüft, ob jede Entscheidung der Runde genau eine Antwort hat (Option, eigene Antwort oder „Später“),
 * und liefert die Antworten dann in der Reihenfolge der Fragekarten.
 */
export function antwortenPruefen(daten: Rundendaten, antworten: Antwort[]): { antworten: Antwort[] } | { problem: string } {
  const gegeben = new Map<string, Antwort>();
  for (const a of antworten) {
    const e = daten.entscheidungen.find((x) => x.id === a.entscheidung);
    if (!e) return { problem: `Entscheidung ${a.entscheidung} gehört nicht zu Runde ${daten.runde}` };
    if (gegeben.has(a.entscheidung)) return { problem: `Entscheidung ${a.entscheidung} ist doppelt beantwortet` };
    if ('option' in a && !e.optionen.some((o) => o.key === a.option)) {
      return { problem: `${a.option} ist keine Option von Entscheidung ${a.entscheidung}` };
    }
    gegeben.set(a.entscheidung, a);
  }
  const geordnet: Antwort[] = [];
  const fehlend: string[] = [];
  for (const e of daten.entscheidungen) {
    const a = gegeben.get(e.id);
    if (a === undefined) fehlend.push(e.id);
    else {
      if ('option' in a) {
        const o=e.optionen.find(x=>x.key===a.option);
        for (const c of o?.konflikte ?? []) {
          const andere=gegeben.get(c.entscheidung);
          if(andere && 'option' in andere && andere.option===c.option)return {problem:c.grund};
        }
      }
      geordnet.push(a);
    }
  }
  return fehlend.length ? { problem: `Unbeantwortet: ${fehlend.join(', ')}` } : { antworten: geordnet };
}
