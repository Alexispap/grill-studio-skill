import {expect,it} from 'vitest';
import {runde1} from './fixtures/team-einladungen.js';
import {rundendatenSchema,antwortenPruefen} from '../src/rundendaten.js';
import {entwurfMit} from '../seite/aenderung.js';

it('Testläufe ersetzen einen Schritt, ohne den ursprünglichen Entwurf zu ändern',()=>{
  const data=structuredClone(runde1);
  data.entwurf.testlauf=[{entscheidung:'d1',aktion:'Senden',ergebnis:'Sofort'}];
  const e=data.entscheidungen[0]!;
  const o=e.optionen[1]!;
  o.probe={aktion:'Anfragen',ergebnis:'Wartet',sonderfaelle:[{fall:'Offline',ergebnis:'Entwurf behalten'}]};
  const r=rundendatenSchema.parse(data);
  expect(entwurfMit(r.entwurf,[{entscheidung:e,option:o.key}]).testlauf?.[0]?.ergebnis).toBe('Wartet');
  expect(r.entwurf.testlauf?.[0]?.ergebnis).toBe('Sofort');
  o.probe.ziel='unbekannt';
  expect(rundendatenSchema.safeParse(data).success).toBe(false);
  delete o.probe.ziel;
  data.entwurf.testlauf.push(data.entwurf.testlauf[0]!);
  expect(rundendatenSchema.safeParse(data).success).toBe(false);
});
it('Beide Antwortreihenfolgen erkennen den Konflikt. Fremde Konfliktziele sind ungültig',()=>{
  const data=structuredClone(runde1);
  const a=data.entscheidungen.map(e=>({entscheidung:e.id,option:e.optionen[0]!.key}));
  const c={...a[1]!,grund:'Kombination ausgeschlossen'};
  data.entscheidungen[0]!.optionen[0]!.konflikte=[c];
  const parsed=rundendatenSchema.parse(data);
  for(const list of [a,[...a].reverse()])expect(antwortenPruefen(parsed,list)).toEqual({problem:c.grund});
  c.entscheidung='unbekannt';
  expect(rundendatenSchema.safeParse(data).success).toBe(false);
});

it('Jedes Demo-Beispiel erfüllt das Datenschema des echten Plugins in beiden Sprachen und Zweigen',async()=>{
  const {readFile}=await import('node:fs/promises');
  const html=await readFile(new URL('../pages/index.html',import.meta.url),'utf8');
  const data=JSON.parse(html.split('id="sample">')[1]!.split('</script>')[0]!);
  for(const name of ['repair','fit','team'])for(const locale of ['de','en']){
    const variants=data[name][locale];
    expect(variants).toHaveLength(2);
    for(const sample of variants)rundendatenSchema.parse(sample.runde);
  }
});

it('Die Variante zeigt das zugehörige Fenster und prüft jedes Sprungziel',async()=>{
  const {windowFor}=await import('../seite/werkstatt.js');
  const data=structuredClone(runde1);
  expect(windowFor(data.entwurf,'d2')?.fenster.id).toBe('s2');
  data.entwurf.testlauf=[{entscheidung:'d2',fenster:'s1',aktion:'Einladen',ziel:'s2',ergebnis:'Formular',sonderfaelle:[{fall:'Offline',ziel:'s1',ergebnis:'Noch einmal'}]}];
  expect(windowFor(data.entwurf,'d2')?.fenster.id).toBe('s1');
  expect(windowFor(data.entwurf,'d2','s2')?.fenster.id).toBe('s2');
  rundendatenSchema.parse(data);
  data.entwurf.testlauf[0]!.sonderfaelle![0]!.ziel='fehlt';
  expect(rundendatenSchema.safeParse(data).success).toBe(false);
});
