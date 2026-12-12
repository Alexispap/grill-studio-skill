# Grill Studio

In Grill Studio wird bei jeder Frage sichtbar, wie die Antwort den geplanten Ablauf verändert.

## Begriffe

### Ablauf

**Vorhaben**:
Das, was in einem Grilling geplant wird; jedes Vorhaben hat seinen eigenen Blueprint.
_Avoid_: Plan, Idee, Feature, Projekt

**Stand**:
Die abgeschlossenen Fragerunden eines Vorhabens. Sie sind in `blueprint.json` gespeichert und bilden den Ausgangspunkt für die nächste Runde.
_Avoid_: Speicherstand, Sitzung, Session

**Grilling**:
Ein Interview, in dem Claude ein Vorhaben Entscheidung für Entscheidung hinterfragt, bis ein gemeinsames Verständnis erreicht ist.
_Avoid_: Befragung, Wizard, Fragebogen

**Entscheidung**:
Ein Punkt im Vorhaben, für den eine Wahl getroffen werden muss.
_Avoid_: Thema, Item, Punkt

**Entscheidungsbaum**:
Alle Entscheidungen eines Grillings, verbunden durch ihre Abhängigkeiten.
_Avoid_: Design-Baum, Fragebaum

**Frontier**:
Alle offenen Entscheidungen, deren Voraussetzungen bereits entschieden sind.
_Avoid_: Warteschlange, nächste Fragen

**Runde**:
Die gesamte Frontier, auf einmal gestellt; die nächste Runde folgt erst nach den Antworten.
_Avoid_: Batch, Schritt

**Empfehlung**:
Die Antwort, die Claude für eine Entscheidung vorschlägt; ein „Ja“ übernimmt sie.
_Avoid_: Default, Vorschlag

**Fakt**:
Eine Information, die Claude selbst nachschlagen kann und deshalb nie als Frage stellt.
_Avoid_: Annahme

### Zustände einer Entscheidung

**Offen**:
Eine Entscheidung, deren Voraussetzungen noch nicht alle entschieden sind.

**An der Frontier**:
Eine offene Entscheidung, die in der aktuellen Runde gestellt wird.

**Entschieden**:
Eine Entscheidung mit einer Antwort.

**Zu prüfen**:
Eine entschiedene Entscheidung, deren Voraussetzung sich nachträglich geändert hat.
_Avoid_: ungültig, veraltet

**Zurückgestellt**:
Eine auf später verschobene Entscheidung; sie wird erst wieder gestellt, wenn sonst keine Fragen übrig sind.
_Avoid_: übersprungen, geparkt

### Blueprint

**Blueprint**:
Die lebende Gesamtansicht des geplanten Produkts, bestehend aus Produktskizze, Entscheidungskarte und Steckbrief.
_Avoid_: Bild, Canvas, Board, Übersicht

**Produktskizze**:
Die Zeichnung des geplanten Produkts, aufgeteilt in Blätter.
_Avoid_: Mockup, Wireframe, Prototyp

**Baustein**:
Ein Teil der Produktskizze aus einem festen Vokabular, etwa Fenster, Feld, Kalender oder Diagramm; Claude nennt nur, was zu sehen ist und was worin steckt, die Seite ordnet an und zeichnet.
_Avoid_: Komponente, Widget, Element, Block

**Zeichen-Baukasten**:
Alle Bausteine samt ihrer Zeichnung in der Seite: als Linienzeichnung auf dem Blatt Screens und gestaltet auf dem Blatt Gestaltung.
_Avoid_: Komponentenbibliothek, UI-Kit, Design-System

**Freie Grafik**:
Der eine Baustein, in dem Claude selbst zeichnet: eine einfache Zeichnung aus geprüften Formen, die nur in ihrem festen Rahmen erscheint. Für alles andere gelten die festen Bausteine.
_Avoid_: SVG-Baustein, Custom-Grafik, Canvas

**Farbrolle**:
Was eine Form einer freien Grafik oder einer Illustration statt einer festen Farbe nennt, etwa `strich` oder `akzent`; die Seite setzt dahinter Bleistift, Tusche oder die Farben der Gestaltung.
_Avoid_: Farbtoken, Farbvariable

**Symbol**:
Eine kleine Linienzeichnung aus der mitgelieferten Symbol-Bibliothek, die ein Baustein beim Namen nennt.
_Avoid_: Icon, Glyphe

**Illustration**:
Eine Figur aus der mitgelieferten Illustrations-Bibliothek, die ein Baustein beim Namen nennt und die sich über Darstellung und Gestaltungswerte einfärbt.
_Avoid_: Grafik (das ist die freie Grafik), Bild, Clipart

**Blatt**:
Eine Ansicht der Produktskizze für einen Aspekt des Vorhabens: Screens, Architektur oder Gestaltung.
_Avoid_: Tab, Seite, View

**Gestaltung**:
Das Aussehen des Vorhabens, beschrieben durch sieben Gestaltungswerte (Stimmung, Farbe, Hell/Dunkel, Schrift, Kanten, Flächen, Dichte); auch das Blatt, das ein Fenster des Vorhabens damit gestaltet zeigt.
_Avoid_: Design, Theme, Styling, Look

**Gestaltungswert**:
Ein Wert der Gestaltung aus einem festen Vokabular, etwa die Kanten „rund“; die Seite rechnet daraus Farbtöne, Schriften, Rundungen und Abstände.
_Avoid_: Token, Style, Einstellung

**Stimmung**:
Der Gestaltungswert, der zuerst entschieden wird; jede seiner Optionen setzt alle übrigen Gestaltungswerte als Entwurf.
_Avoid_: Theme, Richtung, Preset

**Stilblatt**:
Die Übersicht der Gestaltung neben dem gestalteten Fenster: Farbfelder, Schriftprobe, Knopf und die Gestaltungswerte, Entwurf in Bleistift, Festes in Tusche.
_Avoid_: Styleguide, Stylesheet, Moodboard

**Entscheidungskarte**:
Die sichtbare Form des Entscheidungsbaums mit dem Zustand jeder Entscheidung.
_Avoid_: Mindmap, Baumansicht

**Steckbrief**:
Die Textebene des Blueprints: Problem, Nutzer:in, Kernablauf, Umfang, Nicht-Ziele, offene Risiken, Offene Fragen.
_Avoid_: One-Pager, PRD, Spec

**Offene Frage**:
Eine Entscheidung, die zweimal zurückgestellt wurde; sie bleibt unentschieden und steht deshalb im Steckbrief.
_Avoid_: offener Punkt, TODO

**Entwurf**:
Ein Teil des Blueprints, der auf einer noch nicht bestätigten Empfehlung beruht. Die ganze Zeichnung heißt Produktskizze, nicht Entwurf.
_Avoid_: Platzhalter, Annahme, Vorschlag

**Bestand**:
Ein Teil des Blueprints, der zeigt, was im Code schon existiert.
_Avoid_: Altbestand, Legacy, Ist-Zustand

**Verknüpfung**:
Die Beziehung zwischen einer Entscheidung und den Teilen der Produktskizze, die sie geformt hat.
_Avoid_: Link, Trace, Mapping

### Antworten

**Fragekarte**:
Die Form, in der eine Entscheidung an der Frontier zur Antwort vorliegt.
_Avoid_: Dialog, Formular

**Option**:
Eine anklickbare Antwortmöglichkeit auf einer Fragekarte.
_Avoid_: Optionskarte, Auswahl, Choice

**Geräte-Umschalter**:
Der Schalter auf dem Blatt Gestaltung, der dasselbe Fenster wie entworfen, für Handy, für Desktop oder für beide nebeneinander zeigt; eine reine Ansicht, die nichts am Stand ändert.
_Avoid_: Responsive-Modus, Breakpoint-Schalter, Viewport

**Bildkachel**:
Eine Option, die als verkleinertes gestaltetes Fenster erscheint; so zeigen sich die Optionen einer Entscheidung zur Gestaltung.
_Avoid_: Thumbnail, Swatch, Vorschaubild

**Vorschau**:
Die angedeutete Veränderung der Produktskizze, die eine Option bewirken würde, sichtbar bevor man sie wählt.
_Avoid_: Preview, Ghost
