// Die Gestaltung eines Vorhabens in den Rundendaten (ADR 0005): sieben Gestaltungswerte aus einem festen Vokabular, je
// mit der Entscheidung, die sie formt. Claude nennt nur diese Werte; die Seite rechnet daraus Farbtöne, Schriften,
// Rundungen und Abstände (seite/gestaltungswerte.js). Der Skill nennt Claude das Vokabular (SKILL.md, „Gestaltung“).
import { z } from 'zod';
import { ASPEKTE, ASPEKTNAMEN, FARBWERT, GESTALTUNGSWERTE, inWorten, stilwerte, variablen } from '../seite/gestaltungswerte.js';

/** Ein fester Wert aus dem Vokabular; die Meldung nennt den Gestaltungswert und was er kennt. */
const fest = <const W extends readonly [string, ...string[]]>(aspekt: keyof typeof GESTALTUNGSWERTE, werte: W) =>
  z.enum(werte, {
    error: (problem) => `Gestaltungswert ${aspekt}: „${String(problem.input)}“ gibt es nicht. Bekannt: ${werte.join(', ')}`,
  });

const WERT = {
  stimmung: z
    .string({ error: 'Gestaltungswert stimmung: ein kurzer Name, etwa „Ruhig“' })
    .trim()
    .min(1, 'Gestaltungswert stimmung: ein kurzer Name, etwa „Ruhig“')
    .max(24, 'Gestaltungswert stimmung: höchstens 24 Zeichen, nur ein Kurzname')
    .describe('Freier Kurzname der Stimmung, z. B. „Ruhig“; nur Anzeige'),
  farbe: z
    .strictObject(
      {
        name: z.string({ error: 'Gestaltungswert farbe: braucht name, etwa „Tanne“' }).trim().min(1, 'Gestaltungswert farbe: braucht name, etwa „Tanne“'),
        wert: z
          .string({ error: 'Gestaltungswert farbe: wert ist eine Farbe der Form #rrggbb, etwa #1f6b52' })
          .regex(FARBWERT, { error: (problem) => `Gestaltungswert farbe: „${String(problem.input)}“ ist keine Farbe der Form #rrggbb, etwa #1f6b52` }),
      },
      { error: 'Gestaltungswert farbe: ein Objekt { name, wert } mit wert als #rrggbb' },
    )
    .describe('Die eine Farbe des Vorhabens: { name, wert } mit wert als #rrggbb; passend zum Vorhaben vorschlagen'),
  modus: fest('modus', GESTALTUNGSWERTE.modus),
  schrift: fest('schrift', GESTALTUNGSWERTE.schrift),
  kanten: fest('kanten', GESTALTUNGSWERTE.kanten),
  flaechen: fest('flaechen', GESTALTUNGSWERTE.flaechen),
  dichte: fest('dichte', GESTALTUNGSWERTE.dichte),
};

/** Ein Gestaltungswert des Entwurfs mit der Entscheidung, die ihn formt. */
const mitEntscheidung = <W extends z.ZodType>(wert: W) =>
  z.strictObject({
    wert,
    entscheidung: z.string().min(1).optional().describe('ID der Entscheidung, die diesen Wert formt; ohne steht er fest in Tusche'),
  });

export const gestaltungSchema = z
  .strictObject({
    stimmung: mitEntscheidung(WERT.stimmung),
    farbe: mitEntscheidung(WERT.farbe),
    modus: mitEntscheidung(WERT.modus),
    schrift: mitEntscheidung(WERT.schrift),
    kanten: mitEntscheidung(WERT.kanten),
    flaechen: mitEntscheidung(WERT.flaechen),
    dichte: mitEntscheidung(WERT.dichte),
    fenster: z
      .string()
      .min(1)
      .optional()
      .describe('id des Fensters vom Blatt screens, das das Blatt gestaltung gestaltet zeigt; ohne das erste'),
  })
  .describe(
    'Die Gestaltung des Vorhabens für das Blatt gestaltung: alle sieben Gestaltungswerte, aufgelöst wie Bausteine und Steckbrief ' +
      '(Antworten, sonst Empfehlungen), je { wert, entscheidung }. Festes Vokabular, die Seite rechnet daraus alles Weitere: Skill, „Gestaltung“',
  );

export const gestaltungsaenderungSchema = z
  .strictObject({
    stimmung: WERT.stimmung.optional(),
    farbe: WERT.farbe.optional(),
    modus: WERT.modus.optional(),
    schrift: WERT.schrift.optional(),
    kanten: WERT.kanten.optional(),
    flaechen: WERT.flaechen.optional(),
    dichte: WERT.dichte.optional(),
  })
  .describe('Die Gestaltungswerte, die mit dieser Option anders sind: nur die bloßen Werte, ihre Entscheidungen bleiben');

export type Gestaltung = z.infer<typeof gestaltungSchema>;
export type Gestaltungsaenderung = z.infer<typeof gestaltungsaenderungSchema>;
/** Die bloßen Gestaltungswerte, ohne ihre Entscheidungen. */
export type Stilwerte = Required<Gestaltungsaenderung>;

/**
 * Der Abschnitt „Gestaltung“ für steckbrief.md: die sieben Werte in Worten und die CSS-Variablen, die daraus folgen,
 * damit der Bau des Vorhabens sie übernehmen kann. Ein Wert, dessen Entscheidung nicht `inTusche` steht, beruht auf einer
 * unbestätigten Empfehlung und ist als Entwurf markiert.
 */
export function gestaltungAlsMarkdown(gestaltung: Gestaltung, inTusche: ReadonlySet<string>): string {
  const werte = stilwerte(gestaltung);
  const zeilen = ASPEKTE.map((aspekt) => {
    const { entscheidung } = gestaltung[aspekt];
    const zusatz = aspekt === 'farbe' ? ` (${werte.farbe.wert.toLowerCase()})` : '';
    return `- ${ASPEKTNAMEN[aspekt]}: ${inWorten(aspekt, werte)}${zusatz}${entscheidung && !inTusche.has(entscheidung) ? ' (Entwurf)' : ''}`;
  });
  const css = Object.entries(variablen(werte)).map(([name, wert]) => `  --${name}: ${wert};`);
  return `## Gestaltung\n\n${zeilen.join('\n')}\n\n\`\`\`css\n:root {\n${css.join('\n')}\n}\n\`\`\``;
}
