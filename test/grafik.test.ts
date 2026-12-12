// Ticket #29, ADR 0006: die freie Grafik. Der Leser lässt nur eine geprüfte Auswahl an Formen und Attributen durch und
// nennt für alles andere den Grund. Geprüft wird er hier für sich, mit feindlichen Eingaben; dass das Studio damit eine
// Runde ablehnt, prüft test/studio.test.ts, dass die Seite nur aus seinem Baum zeichnet, test/browser-skizze.test.ts.
import { describe, expect, it } from 'vitest';
import { FARBROLLEN, grafikLesen } from '../seite/grafik.js';

const svg = (inhalt: string, huelle = 'viewBox="0 0 300 200"') => `<svg ${huelle}>${inhalt}</svg>`;
const grund = (text: unknown) => grafikLesen(text).grund ?? '';

describe('Freie Grafik: der Leser', () => {
  it('liest eine einfache Zeichnung als Baum aus Formen mit geprüften Attributen', () => {
    const { grafik } = grafikLesen(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200">
        <rect x="20" y="20" width="260" height="160" rx="8" fill="flaeche" stroke="strich"/>
        <g transform="translate(40 60) rotate(-4)" fill='akzent' stroke="none">
          <circle cx="0" cy="0" r="12.5"/>
          <path d="M0 0 L10 10 C 20 20, 30 20, 40 10 Z"/>
        </g>
        <polyline points="10,10 20,30 40,5" stroke-width="2" stroke-linecap="round"/>
        <text x="150" y="100" text-anchor="middle" font-size="14" font-weight="bold">Tisch 4 &amp; 5 &lt;frei&gt;</text>
      </svg>`);
    expect(grafik?.blatt).toEqual([0, 0, 300, 200]);
    expect(grafik?.formen.map((form) => form.tag)).toEqual(['rect', 'g', 'polyline', 'text']);
    expect(grafik?.formen[0]?.attribute).toEqual({ x: '20', y: '20', width: '260', height: '160', rx: '8', fill: 'flaeche', stroke: 'strich' });
    expect(grafik?.formen[1]?.kinder.map((form) => form.tag)).toEqual(['circle', 'path']);
    // Text ist Text: Was wie Markup aussieht, bleibt Zeichen für Zeichen stehen.
    expect(grafik?.formen[3]?.text).toBe('Tisch 4 & 5 <frei>');
  });

  it('kennt als Farben nur die Farbrollen und none', () => {
    for (const rolle of [...FARBROLLEN, 'none']) expect(grafikLesen(svg(`<rect width="1" height="1" fill="${rolle}" stroke="${rolle}"/>`)).grafik, rolle).toBeDefined();
    for (const fest of ['#ff0000', 'red', 'rgb(255,0,0)', 'currentColor', 'var(--tusche)', 'url(#verlauf)', 'hsl(0 100% 50%)']) {
      expect(grund(svg(`<rect width="1" height="1" fill="${fest}"/>`)), fest).toMatch(/„fill“ in <rect> (erwartet eine Farbrolle \(strich, leise, flaeche, mulde, ton, akzent\) oder none, keine feste Farbe|enthält Zeichen oder Verweise)/);
    }
  });

  it('lehnt Skripte, Ereignisse, Verweise, Einbettungen und Stile ab und nennt den Grund', () => {
    const feindlich: [string, RegExp][] = [
      [svg('<script>alert(1)</script>'), /<script> ist nicht erlaubt: Eine freie Grafik enthält keine Skripte/],
      [svg('<SCRIPT>alert(1)</SCRIPT>'), /<SCRIPT> ist nicht erlaubt: Eine freie Grafik enthält keine Skripte/],
      [svg('<rect width="1" height="1" onclick="alert(1)"/>'), /„onclick“ ist nicht erlaubt: Eine freie Grafik reagiert auf nichts/],
      [svg('<rect width="1" height="1" ONLOAD="alert(1)"/>'), /„ONLOAD“ ist nicht erlaubt/],
      [svg('<circle r="1"/>', 'viewBox="0 0 1 1" onload="alert(1)"'), /„onload“ ist nicht erlaubt/],
      [svg('<image href="https://example.com/a.png" width="10" height="10"/>'), /<image> ist nicht erlaubt: Eine freie Grafik bettet nichts ein/],
      [svg('<image href="data:image/png;base64,AAAA" width="10" height="10"/>'), /<image> ist nicht erlaubt/],
      [svg('<use href="#a"/>'), /<use> ist nicht erlaubt/],
      [svg('<use xlink:href="https://example.com/x.svg#a"/>'), /<use> ist nicht erlaubt/],
      [svg('<a href="javascript:alert(1)"><rect width="1" height="1"/></a>'), /<a> ist nicht erlaubt/],
      [svg('<rect width="1" height="1" href="https://example.com"/>'), /„href“ ist nicht erlaubt: Eine freie Grafik verweist auf nichts/],
      [svg('<rect width="1" height="1" xlink:href="#a"/>'), /„xlink:href“ ist nicht erlaubt/],
      [svg('<foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>'), /<foreignObject> ist nicht erlaubt/],
      [svg('<iframe src="https://example.com"/>'), /<iframe> ist nicht erlaubt/],
      [svg('<style>rect{fill:url(https://example.com/a.png)}</style>'), /<style> ist nicht erlaubt: Stile, Verläufe und Vorlagen gibt es nicht/],
      [svg('<style>@font-face{font-family:x;src:url(https://example.com/x.woff2)}</style>'), /<style> ist nicht erlaubt/],
      [svg('<rect width="1" height="1" style="fill:url(https://example.com/a.png)"/>'), /„style“ ist nicht erlaubt/],
      [svg('<rect width="1" height="1" class="k-fenster"/>'), /„class“ ist nicht erlaubt/],
      [svg('<rect width="1" height="1" id="skizze"/>'), /„id“ ist nicht erlaubt/],
      [svg('<defs><linearGradient id="a"/></defs>'), /<defs> ist nicht erlaubt/],
      [svg('<filter id="f"><feImage href="https://example.com/a.png"/></filter>'), /<filter> ist nicht erlaubt/],
      [svg('<animate attributeName="href" to="javascript:alert(1)"/>'), /<animate> ist nicht erlaubt: Eine freie Grafik bewegt sich nicht/],
      [svg('<set attributeName="onclick" to="alert(1)"/>'), /<set> ist nicht erlaubt/],
      [svg('<text font-family="url(https://example.com/x.woff2)">a</text>'), /<text> kennt „font-family“ nicht/],
      [svg('<text x="1" y="1">a<tspan onclick="x">b</tspan></text>'), /In <text> steht nur Text, keine weitere Form/],
      [svg('<text x="1" y="1">&#x3C;script&#x3E;</text>'), /In Texten gibt es nur &amp; &lt; &gt; &quot; und &apos;/],
      [svg('<text x="1" y="1">&xxe;</text>'), /In Texten gibt es nur/],
      [svg('<rect width="1" height="1" transform="matrix(1 0 0 1 0 0)"/>'), /„transform“ in <rect> erwartet translate/],
      [svg('<rect width="100%" height="1"/>'), /„width“ in <rect> erwartet eine Zahl ab 0 ohne Einheit/],
      [svg('<path d="M0 0 L10 10" fill="&quot;><script>alert(1)</script>"/>'), /enthält Zeichen oder Verweise, die nicht erlaubt sind/],
      [svg('<path d="M0 0 url(javascript:alert(1))"/>'), /enthält Zeichen oder Verweise|„d“ in <path> erwartet Pfadbefehle/],
      [svg('<rect width="1" height="1" __proto__="x"/>'), /<rect> kennt „__proto__“ nicht/],
      [svg('<rect width="1" height="1" constructor="x"/>'), /<rect> kennt „constructor“ nicht/],
      [svg('<constructor/>'), /<constructor> gibt es in einer freien Grafik nicht/],
      [svg('<svg viewBox="0 0 1 1"><circle r="1"/></svg>'), /<svg> gibt es in einer freien Grafik nicht/],
      [svg('<!-- <script>alert(1)</script> --><circle r="1"/>'), /Kommentare \(<!-- … -->\) sind nicht erlaubt/],
      [svg('<![CDATA[<script>alert(1)</script>]]>'), /Vorspann wie/],
      ['<?xml version="1.0"?>' + svg('<circle r="1"/>'), /Vorspann wie/],
      ['<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>' + svg('<text>&xxe;</text>'), /Vorspann wie/],
      [svg('<circle r="1"/>') + '<script>alert(1)</script>', /Nach <\/svg> steht nichts mehr/],
      [svg('<circle r="1"/>', 'viewBox="0 0 1 1" xmlns="http://www.w3.org/1999/xhtml"'), /„xmlns“ ist „http:\/\/www.w3.org\/2000\/svg“ oder fehlt/],
      [svg('<circle r="1"/>', 'viewBox="0 0 1 1" xmlns:xlink="http://www.w3.org/1999/xlink"'), /<svg> kennt „xmlns:xlink“ nicht/],
      [svg('<circle r="1"/>', ''), /<svg> braucht „viewBox“ mit vier Zahlen/],
      [svg('<circle r="1"/>', 'viewBox="0 0 0 10"'), /<svg> braucht „viewBox“/],
      ['<div><svg viewBox="0 0 1 1"/></div>', /Die Zeichnung beginnt mit <svg viewBox="…">/],
      ['<img src=x onerror=alert(1)>', /Die Zeichnung beginnt mit <svg/],
      [svg('Hallo <circle r="1"/>'), /Zwischen den Formen steht kein Text/],
      [svg('<rect width="1" height="1"><circle r="1"/></rect>'), /<rect> enthält nichts; nur <g> fasst Formen zusammen/],
      [svg('<rect width=1 height=1/>'), /braucht einen Wert in Anführungszeichen/],
      [svg('<rect width="1" width="2" height="1"/>'), /„width“ steht in <rect> doppelt/],
      [svg('<g><circle r="1"/>'), /ist nicht (mit <\/g> )?geschlossen/],
      [svg(''), /ist leer/],
      ['', /ist ein SVG-Text/],
    ];
    for (const [text, erwartet] of feindlich) expect(grund(text), text.slice(0, 80)).toMatch(erwartet);
    expect(grund(42)).toMatch(/ist ein SVG-Text/);
    expect(grund({ tag: 'script' })).toMatch(/ist ein SVG-Text/);
  });

  it('begrenzt Länge, Zahl der Formen und Tiefe', () => {
    expect(grund(svg('<circle r="1"/>'.repeat(301)))).toMatch(/hat zu viele Formen: höchstens 300/);
    expect(grafikLesen(svg('<circle r="1"/>'.repeat(300))).grafik?.formen).toHaveLength(300);
    expect(grund(svg(`${'<g>'.repeat(7)}<circle r="1"/>${'</g>'.repeat(7)}`))).toMatch(/ist zu tief verschachtelt/);
    expect(grund(svg(`<path d="M0 0${' L1 1'.repeat(5000)}"/>`))).toMatch(/ist zu lang: höchstens 20000 Zeichen/);
    expect(grund(svg(`<text x="0" y="0">${'a'.repeat(201)}</text>`))).toMatch(/Der Text in <text> ist zu lang/);
  });
});
