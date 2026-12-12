# grill-studio – Konzept

Stand 2026-11-21. Ergebnis eines Grillings mit 31 Entscheidungen. Begriffe: [GLOSSARY.md](../GLOSSARY.md). Entscheidungen mit Begründung: [docs/adr/](adr/).

## Kern

grill-studio ist ein Grilling, bei dem man Antworten anklickt und gleichzeitig ein Bild des Vorhabens entsteht: der **Blueprint**. Von Runde 1 an zeigt er das ganze Produkt als **Entwurf** in Bleistift; jede Entscheidung zieht ihren Teil in Tusche nach. Man sieht also nicht nur, *was* entschieden ist, sondern *wie das Produkt dadurch aussieht*.

Die Fragen und das Glossar folgen den mitgelieferten Anleitungen von Matt Pocock. [Quellen und Lizenzen](../THIRD_PARTY.md)

## Für wen

Leute, die mit Claude Code an einer Codebasis arbeiten. Die Oberfläche kommt ohne Fachjargon aus, damit auch Nicht-Entwickler:innen folgen können. Claude schlägt Fakten weiter selbst im Code nach, statt danach zu fragen.

## Eine Session

1. `/grill-studio:grill-studio <Idee>` im Chat. Liegt für das Vorhaben schon ein Blueprint im Repo, geht es dort weiter.
2. Die Seite öffnet sich von selbst: in der Desktop-App im Browser-Bereich neben dem Chat, im Terminal in einem Browser-Tab.
3. Claude zeichnet den Entwurf und stellt Runde 1.
4. Man beantwortet die Fragekarten. Ist die letzte beantwortet, geht die Runde automatisch an Claude; die gewählten Teile werden sofort in Tusche nachgezogen, während Claude die nächste Runde vorbereitet.
5. Das wiederholt sich, bis keine Entscheidung mehr offen ist. Dann ist der Blueprint ganz in Tusche und es gibt einen Button: **Passt so**.
6. Mit der Bestätigung entstehen `steckbrief.md` und `blueprint.html`. Die Datei `blueprint.json` enthält die abgeschlossenen Runden zum Fortsetzen.

Im Chat steht pro Runde nur eine Zeile. Geantwortet wird nur auf der Seite; was man während einer Runde in den Chat schreibt, gilt als Rückfrage oder Kommentar.

## Seitenaufbau

```
┌─────────────┬───────────────────────────────┬──────────────┐
│ Gliederung  │ [Screens] [Archit.] [Gestalt.]│ Steckbrief · │
│ ● Wer lädt  │                               │ Begriffe ·   │
│ ◉ Einladung │        Produktskizze          │ ADRs         │
│   ○ Rolle   │   (füllt die Fläche, Raster)  │ (ausziehbar) │
│   ○ Gültigk.│                               │              │
├─────────────┴───────────────────────────────┴──────────────┤
│ Wer darf einladen?                                    Mehr │
│ ┌ 1 ──────────┐ ┌ 2 ──────────┐ ┌ 3 ──────────┐            │
│ │ Nur Admins  │ │ Alle        │ │ Alle, Admin │  Kacheln   │
│ └─────────────┘ └─────────────┘ └─────────────┘            │
│ Eigene Antwort · Später                            ●●○○○   │
└────────────────────────────────────────────────────────────┘
```

Funktioniert schmal (neben dem Chat) wie breit. Die Produktskizze bleibt immer das größte Element. Die Gliederung links zeigt die Entscheidungen.

## Der Blueprint

- **Produktskizze**, aufgeteilt in **Blätter**: *Screens*, *Architektur* und, für Vorhaben mit Oberfläche, *Gestaltung*. Claude wählt, welche Blätter zum Vorhaben passen.
- **Entscheidungskarte** als Gliederung links: eingerückt nach Abhängigkeit, Zustand als Symbol, offene Entscheidungen in Handschrift, entschiedene in Druckschrift. Ein Klick wirkt wie ein Klick auf die Skizze.
- **Steckbrief**: Problem, Nutzer:in, Kernablauf, Umfang, Nicht-Ziele, offene Risiken, Offene Fragen. Füllt sich nach derselben Bleistift-zu-Tusche-Logik.
- **Verknüpfung**: Fährt man über eine Entscheidung, leuchten die Teile der Skizze auf, die sie geformt hat, und umgekehrt.

Zeichen-Sprache:

| Darstellung | Bedeutung |
|---|---|
| Bleistift, gestrichelt | Entwurf: beruht auf einer noch nicht bestätigten Empfehlung |
| Tusche | Entschieden |
| Dünne graue Tusche | Bestand: existiert schon im Code |
| Bleistift, kurz umgezeichnet | Vorschau beim Darüberfahren über eine Option |

Zustände einer Entscheidung: *Offen*, *An der Frontier*, *Entschieden*, *Zu prüfen*, *Zurückgestellt*.

## Fragekarte

- Immer nur eine Karte sichtbar; Punkte zeigen die Runde und springen direkt zu einer Frage.
- Die Frage steht in Serifenschrift.
- 2–4 **Optionen** als Kacheln mit großer Ziffer, nur mit ihrem Namen. Die **Empfehlung** ist vormarkiert; Enter übernimmt sie.
- **Mehr** (aufklappbar): Hintergrund zur Frage und Begründung der Empfehlung, von Claude gleich mitgeliefert, also ohne Wartezeit.
- Zusätze: **Eigene Antwort** (Freitext) und **Später**.
- **Vorschau**: Fährt man über eine Option, zeigt die Skizze, wie sie sich ändern würde.
- Tastatur: 1–4 wählen, Enter bestätigt, Pfeiltasten blättern.

Grundregel für die ganze Oberfläche: **kein Fülltext**. Erklärungen gibt es nur auf Abruf.

## Regeln im Ablauf

- **Runde**: die gesamte Frontier auf einmal, wie bei `grilling`. Keine Obergrenze.
- **Zurückgehen**: Klick auf eine entschiedene Entscheidung (in der Karte oder auf ihren Teil der Skizze) öffnet sie wieder. Alles, was davon abhängt, wird *Zu prüfen* und kommt in der nächsten Runde mit der alten Antwort vormarkiert.
- **Klick auf einen Entwurf-Teil** zeigt, auf welche offenen Entscheidungen er wartet. Vorziehen geht nicht; die Reihenfolge der Runden bleibt erhalten.
- **Später**: Die Entscheidung wird *Zurückgestellt* und kommt erst wieder, wenn sonst nichts mehr offen ist. Wird sie erneut verschoben, landet sie als *Offene Frage* im Steckbrief.
- **Eigene Antwort**: Der betroffene Teil bleibt Bleistift, bis Claude die Antwort verarbeitet hat.

## Ergebnis im Repo

```
GLOSSARY.md oder CONTEXT.md      ← gemeinsame Begriffe im Projekt
docs/adr/NNNN-*.md               ← laufend, nur wenn ein ADR nötig ist
docs/blueprints/<vorhaben>/      ← Name klein, Umlaute umschrieben: team-einladungen
  blueprint.json                 ← nach jeder Runde, zum Fortsetzen
  blueprint.html                 ← zum Teilen, öffnet sich in jedem Browser, nur Ansicht
  steckbrief.md
```

## Technik

- **Claude-Code-Plugin** mit einer Anleitung für Claude und einem lokalen Server. [Start im Projektordner](../README.md#lokal-starten)
- **Lokale Webseite**, ausgeliefert vom MCP-Server. Claude wartet in einem Werkzeug-Aufruf auf die Antworten einer Runde ([ADR 0001](adr/0001-lokale-webseite-mit-wartendem-mcp-werkzeug.md)). Startet der Server nicht, läuft das Grilling als Text weiter.
- **Bausteine statt fertigem SVG**: Claude beschreibt die Skizze als Bäume aus Bausteinen (Schritte, Fenster, Felder, Listen, Chat-Blasen, Knoten usw.) ohne Positionen, die jeweils ihre Entscheidung kennen; ein fester Zeichen-Baukasten in der Seite ordnet sie an und zeichnet sie ([ADR 0002](adr/0002-produktskizze-als-bausteine-statt-svg.md), [ADR 0004](adr/0004-anordnung-durch-die-seite.md)). Einzige Ausnahme ist die freie Grafik in ihrem festen Rahmen ([ADR 0006](adr/0006-freie-grafik-im-festen-rahmen.md)). Das Werkzeug-Schema nennt nur die grobe Form; alle Typen und Felder stehen im Skill (`bausteine.md`), damit sie nicht in jeder Sitzung im Kontext liegen. Das Studio prüft den Baum und meldet Claude, was nicht passt.
- **Gestaltung als festes Vokabular**: sieben Gestaltungswerte statt freier Styles; die Seite rechnet daraus das Aussehen ([ADR 0005](adr/0005-gestaltung-als-festes-vokabular.md)).
- **Entwurf ab Runde 1** ([ADR 0003](adr/0003-bleistift-entwurf-ab-runde-1.md)).
- Die Anleitungen für `grilling` und `domain-modeling` sind im Plugin enthalten.

Was eine Runde an Daten enthält:

- die Entscheidungen der Frontier mit Platz im Entscheidungsbaum und Abhängigkeiten
- je Entscheidung: Frage, Optionen, Empfehlung, Text für *Mehr*
- je Option: die Änderung an den Bausteinen (für Vorschau und sofortiges Nachziehen)
- der aktuelle Entwurf des ganzen Blueprints, inklusive Steckbrief und Gestaltungswerten
- neue Begriffe und ADRs seit der letzten Runde

## Gestaltung der Seite

Grill Studio zeigt den Entwurf als Handskizze. Das Aussehen des geplanten Produkts lässt sich auf dem Blatt *Gestaltung* festlegen.

- **Papier**: warmes Zeichenpapier mit Punktraster statt blauem Karopapier.
- **Bleistift** steht für alles Unbestätigte: in Gliederung und Steckbrief als Handschrift (Caveat), in der Produktskizze seit dem Storyboard als gestrichelte Linie, mit der Entscheidung am Rand in Handschrift.
- **Tusche** ist präzise: saubere Linien, Beschriftung in Monospace (JetBrains Mono). Der Schritt von Bleistift zu Tusche ist damit auch ein Schritt von Skizze zu technischer Zeichnung.
- **Nachziehen**: Beim Absenden zieht sich die Tusche als Linie nach, gestaffelt Teil für Teil (etwa 0,8 s je Teil).
- **Vorschau** in Rotstift (rostrot), **Zu prüfen** in Ocker, **Bestand** in hellem Grau.
- **Schrift**: Fragen in Fraunces, Oberfläche in Inter.
- Auf den Blättern Screens und Architektur Linienzeichnung, keine Farben im Produkt selbst, aber echte Oberflächenteile mit echten Beispielinhalten statt Platzhaltern. Die Fragekarten bleiben ruhig, damit die Skizze das visuelle Gewicht trägt.
- Die Oberfläche spricht die Sprache des Grillings; hell und dunkel folgen dem System. Für den Dark Mode gilt weiter „tiefes Tintenblau“ aus dem Grilling; Variante C zeigt diese Palette.

## Blatt Gestaltung

Das Aussehen des Produkts lässt sich Frage für Frage festlegen. Jede Auswahl ist direkt im Entwurf sichtbar.

- Das Blatt zeigt ein Fenster des Blatts Screens **gestaltet**: dieselben Bausteine, aber mit echten Farben, Schriften, Rundungen und Abständen. Daneben das **Stilblatt** mit Farbfeldern, Schriftprobe, Knopf und den Gestaltungswerten.
- Sieben **Gestaltungswerte** aus einem festen Vokabular: Stimmung (freier Kurzname), Farbe (Name und `#rrggbb`), Hell/Dunkel, Schrift (sachlich, editorial, technisch, freundlich), Kanten (eckig, sanft, rund), Flächen (Linie, Schatten, Farbe), Dichte (kompakt, ausgewogen, luftig). Die Seite rechnet daraus alles Weitere; Schriften sind nur mitgelieferte und Systemschriften.
- Entscheidungen zur Gestaltung sind gewöhnliche Entscheidungen. Ihre Optionen erscheinen als **Bildkacheln**: je Option das gestaltete Fenster, verkleinert. Zeigen auf eine Kachel ist die Vorschau im großen Fenster (Rahmen in Rotstift), Wählen zieht nach.
- Die **Stimmung** kommt zuerst. Ihre Optionen setzen alle übrigen Werte als Entwurf; jede weitere Antwort macht einen Wert fest. Im Stilblatt stehen Entwurfswerte in Handschrift, feste in Druckschrift, wie im Steckbrief; ein Klick auf einen festen Wert öffnet seine Entscheidung wieder.
- Der **Ton** der Texte ist eine Entscheidung auf diesem Blatt ohne eigenen Gestaltungswert: Ihre Optionen texten Bausteine um.
- Der **Geräte-Umschalter** über dem Fenster zeigt es *Wie entworfen*, als *Handy*, als *Desktop* oder *Beide* nebeneinander: dieselben Bausteine und Gestaltungswerte, von der Seite für das Gerät angeordnet ([ADR 0004](adr/0004-anordnung-durch-die-seite.md)). Er ist eine reine Ansicht: Er ändert nichts am Stand, braucht keine Runde, und Claude schickt dafür nichts. Auf dem Handy stapeln sich Spalten und Teilung, Reihen brechen um, die Kopfzeile wird knapp (Knöpfe mit Symbol zeigen nur das Symbol, Zusatztexte entfallen), eine Seitenleiste mit Liste oder Menü rückt als Leiste aus kurzen Einträgen nach oben, und Tabellen ab drei Spalten werden je Zeile ein Stapel aus Spalte und Wert. Auf dem Desktop bekommt ein als Handy entworfenes Fenster eine mittige Spalte begrenzter Breite. *Beide* zeigt Desktop und Handy in fester Breite und verkleinert sie gemeinsam, bis sie in die Fläche passen. Fenster der Art Terminal und Meeting-App haben keine Geräte: Dort fehlt der Umschalter. Die Bildkacheln zeigen das Fenster immer wie entworfen. Auch `blueprint.html` hat den Umschalter.
- Hell und dunkel der Seite und der Modus des Vorhabens sind getrennt: Das gestaltete Fenster sieht auf heller und dunkler Seite gleich aus.
- Nach „Passt so“ zeigt `blueprint.html` das Blatt mit; `steckbrief.md` bekommt einen Abschnitt *Gestaltung* mit den Werten und den CSS-Variablen daraus, damit der Bau des Vorhabens sie übernehmen kann.
- Vorhaben ohne Oberfläche (kein Blatt Screens) haben kein Blatt Gestaltung.

## Bewusst nicht in v1

- Blätter *Terminal* und *Datenmodell*
- Entscheidungen vorziehen
- Gemeinsames Grillen im Team
- Realistische Screens über das eine gestaltete Fenster des Blatts Gestaltung hinaus
- Mod-Panel, nativer Fragedialog, MCP Apps, Artifacts als Oberfläche

## Entscheidungen zur Darstellung

- **Schmale Breite** (2026-11-22): Unter etwa 900 px schrumpft die Gliederung zu einer Punktleiste, damit die Produktskizze neben dem Chat das größte Element bleibt. Vorschlag aus dem Konzept, vom Nutzer mit „bau den Rest fertig“ freigegeben.
- **Lesbarkeit der Produktskizze**. Jeder Schritt zeigt eine Ansicht mit Titel und kurzer Erklärung. Linien verbinden einzelne Teile mit den zugehörigen Entscheidungen. Die Seite verteilt die Bausteine und bringt das passende Element zur Frage ins Bild. Auf dem Blatt Architektur sieht man den Weg der Daten als Zeitleiste. Siehe [ADR 0004](adr/0004-anordnung-durch-die-seite.md).
- **Dark Mode** (2026-11-26): Gebaut wie geplant, Formen aus B, Farben aus C. Die Seite und `blueprint.html` folgen der Systemeinstellung. Dunkel ist das Papier tiefes Tintenblau, Tusche fast weiß, Bleistift ein gedecktes Blaugrau. Abweichung von C: Rotstift ist ein helles Korallrot und Ocker ein helles Gelb, damit sich Vorschau und Zu prüfen auf dem dunklen Grund klar voneinander abheben; alle Texte halten den Kontrast 4,5:1 ein (`test/dunkel.test.ts`).
- **Blatt Gestaltung** (2026-11-26): Gebaut nach Variante A des Gestaltungs-Prototyps, siehe *Blatt Gestaltung* und [ADR 0005](adr/0005-gestaltung-als-festes-vokabular.md). Abweichung vom Prototyp: Das große Fenster ist kein festes Beispiel, sondern ein Fenster des Vorhabens, und es passt sich der Breite an, statt verkleinert zu werden. Für „freundlich“ liefert die Seite die Schrift Nunito mit, weil eine runde Systemschrift nicht in jedem Browser zur Verfügung steht. Auf einer hellen Farbe (etwa Gelb) steht dunkle statt weißer Schrift.
- **Baukasten erweitert** (2026-11-26):
  - **Symbol-Bibliothek:** Statt 56 eigener Symbole liefert die Seite eine Auswahl von rund 360 Symbolen aus Lucide (ISC) mit, unter deutschen Namen und nach Gruppen im Skill gelistet; die bisherigen Namen gelten weiter. Sie kommt beim Bauen aus einem npm-Paket (`npm run symbole`), die Lizenz liegt daneben, zur Laufzeit lädt nichts nach. `blueprint.html` bettet nur die Symbole ein, die der Blueprint benutzt.
  - **28 neue feste Bausteine:** Bedienteile (`auswahl`, `datumswahl`, `regler`, `dialog`, `hinweis`, `leerzustand`), Navigation (`navigation` mit `gruppe` und `ziel`, `fussleiste`, `brotkruemel`, `schrittfolge`), Grafiken (`diagramm`, `kennwert`, `landkarte`, `logo`, `foto`) und größere Ansichten (`kalender` mit `termin`, `kanban` mit `bahn` und `zettel`, `zeitstrahl` mit `ereignis`, `editor`, `abspieler`, `preistabelle` mit `tarif`). Jeder hat seine Linienzeichnung und sein gestaltetes Aussehen und ordnet sich für Handy und Desktop selbst um: Die Seitenleiste wird schmal zur Reihe, der Kalender zur Liste der Tage, die Leiste unten am Desktop zur Reihe unter der Kopfzeile. Kein eigener Baustein wurde das Suchfeld (ein `feld` mit Symbol `suche`). Ein Hinweis zeigt seinen Status gestaltet in festen Farben für Gelingen, Warnung und Fehler; das ist die einzige Farbe neben der des Vorhabens ([ADR 0005](adr/0005-gestaltung-als-festes-vokabular.md)).
  - **Foto-Platzhalter:** `foto` zeigt eine gezeichnete Szene in einer Fläche mit festem Seitenverhältnis, die ihren Inhalt beschneidet. Dort kann später ein Bild aus einer Datei stehen; einen Bildgenerator gibt es bewusst nicht.
  - **Illustrations-Bibliothek:** 18 Figuren aus den „Open Doodles“ von Pablo Stanley, geholt aus dem npm-Paket `react-open-doodles` (MIT; `npm run illustrationen`), unter deutschen Namen für das Feld `figur` (`illustration`, `szene`, `leerzustand`). Jede besteht aus Flächen in zwei Rollen, Tinte und Akzent: Auf dem Blatt Screens stehen sie in Bleistift oder Tusche, auf dem Blatt Gestaltung in Schrift- und Akzentfarbe des Vorhabens, hell wie dunkel. Die Inseln mit ihren sechs Motiven bleiben. `blueprint.html` bettet nur die benutzten Figuren ein.
  - **Freie Grafik:** Der Baustein `grafik` nimmt eine einfache Zeichnung von Claude als SVG-Text auf, für das, was kein fester Baustein ausdrückt (Grundriss, Sitzplan, Schema). Die Seite zeigt sie nur in einem Rahmen mit festem Seitenverhältnis und beschneidet sie; erlaubt ist eine geprüfte Auswahl an Formen und Attributen, Farben sind Farbrollen statt fester Farben, alles andere lehnt das Studio mit dem Grund ab ([ADR 0006](adr/0006-freie-grafik-im-festen-rahmen.md)). Der Skill nennt die festen Bausteine zuerst.

## Grenzen

- **Größe und Wartezeit**. Jede Runde enthält den vollständigen Entwurf und die Änderungen für jede Option. Umfangreiche Vorhaben benötigen entsprechend mehr Zeit und Kontext.
- **Laufende Runde**. Claude wartet auf die letzte Antwort. Solange die Runde offen ist, meldet der Server alle 15 Sekunden, dass er auf die Auswahl wartet. Ein Neuladen im selben Tab kann bereits bestätigte Antworten aus dem Sitzungsspeicher wiederherstellen. Mit dem Ende der Claude-Code-Sitzung endet auch der wartende Aufruf.
- **Darstellung**. Der Baukasten deckt übliche Oberflächen und Abläufe ab. Für Sonderfälle gibt es die [freie Grafik](adr/0006-freie-grafik-im-festen-rahmen.md).

## Weitere Ansätze

Beispiele für andere Ansätze sind [Plannotator](https://plannotator.ai/blog/an-interactive-ui-for-the-grill-me-skill/), [grill-me-sleek](https://github.com/jukanntenn/grill-me-sleek) und der [Visual Companion von Superpowers](https://github.com/obra/superpowers/blob/main/skills/brainstorming/visual-companion.md).
