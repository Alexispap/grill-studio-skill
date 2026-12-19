---
name: grill-studio
description: Plane ein Produkt mit Grill Studio in Fragerunden. Zeige die Folgen jeder Antwort im interaktiven Entwurf oder, ohne Studio-Server, im Chat. Nur auf ausdrücklichen Wunsch nach Grill Studio verwenden.
license: MIT
argument-hint: <Idee>
disable-model-invocation: true
---

Lies zuerst die mitgelieferten Referenzen [grilling](references/grilling.md) und [domain-modeling](references/domain-modeling.md) von Matt Pocock. Die [Lizenz](references/LICENSE-mattpocock-skills.txt) gehört dazu. Die Dateien sind relativ zum Ordner dieses Skills. Es ist keine weitere Skill-Installation erforderlich.

Nutze ihre Methode. Die hier beschriebenen Fragekarten ersetzen das Textformat. Die Frontier umfasst nur Fragen, deren Voraussetzungen bereits geklärt sind. Ermittle überprüfbare Fakten selbst. Wenn keine Unteragenten verfügbar sind, arbeite direkt mit den zugänglichen Quellen. Frage nur nach Entscheidungen. Arbeite immer nur an dem aktuellen Vorhaben und starte keine Umsetzung ohne Auftrag.

Sprich die Sprache der Person. Formuliere Fragen, Optionen und sichtbare Beispieltexte in dieser Sprache. Die Feldnamen und festen Werte für die Werkzeuge bleiben unverändert.

**Ohne die Werkzeuge `studio_open` und `studio_round`** folgst du direkt der Referenz `grilling.md` im Chat. Erkläre kurz, dass die interaktive Ansicht das Plugin braucht. Zeige zu jeder Option an einem konkreten Beispiel, wie sich das Vorhaben dadurch ändert. Nimm freie Antworten auf, frage nur nach tatsächlich offenen Entscheidungen und bestätige am Ende den gemeinsam vereinbarten Ablauf. Behaupte in diesem Modus keinen Datei-Export. Die folgenden Anweisungen zur Oberfläche gelten nur mit beiden Werkzeugen.

Für Grill Studio gilt vor den Referenztexten: Bewahre bestehende Entscheidungen und ungesicherte Änderungen. Markiere abgelöste Entscheidungen mit einem Verweis auf die neue Begründung. Lösche keine früheren ADRs im Rahmen eines Interviews. Beachte eine vorhandene GLOSSARY-MAP.md und arbeite nur im betroffenen Bereich. Verwende pro Bereich ein einziges Glossar. Beachte die Konvention des Projekts, nutze ein vorhandenes CONTEXT.md weiter oder sonst GLOSSARY.md. Die Formatbeispiele liegen in references/GLOSSARY-FORMAT.md und references/ADR-FORMAT.md. Lege neue Dokumente nur für tatsächlich geklärte Begriffe oder getroffene Entscheidungen an.

## Qualität jeder Runde

- Beginne beim wichtigsten Vorgang einer konkreten Person. Zeige ein plausibles Ergebnis und erkläre in „Mehr“, welche Annahme die Empfehlung trägt und wann eine andere Wahl besser passt. Stelle voneinander abhängige Fragen in getrennten Runden.
- Zeige in jeder Alternative genau die Konsequenz, über die entschieden wird. Prüfe vor dem Senden anhand stabiler IDs, wie sich Skizze, Beschriftungen, Ablauf und Steckbrief ändern. Erfinde keine Bildschirmänderung für rein interne Entscheidungen.
- Prüfe bei Bedarf einen konkreten Grenzfall wie Doppelbuchung, leere Liste, fehlende Berechtigung oder Verbindungsabbruch. Kläre nur Folgen, die das vereinbarte Ziel verändern. Halte auch freie Antworten fest und zeige ihre Folgen im nächsten Entwurf.
- Gehe vor dem Abschluss den Weg von der ersten Handlung bis zum Ergebnis durch. Gleiche die bestätigten Antworten mit Skizze und Steckbrief ab. Prüfe bei geänderten Voraussetzungen auch die abhängigen Entscheidungen. Lasse offene Annahmen sichtbar und bitte um Bestätigung vor der Umsetzung.

## Produktansicht und interaktiver Test

- Folio zeigt kurze Erklärungen aus `mehr` bis 220 Zeichen direkt unter der Frage. Nenne in ein bis zwei Sätzen die konkrete Folge der Entscheidung. Halte `kurz` für die Navigation knapp. Für den A/B-Vergleich (Duett) gib jeder Option einen eindeutigen Namen und beschreibe den Unterschied in `abwaegung`, wenn er nicht direkt im Entwurf sichtbar ist. Vergleiche möglichst denselben Bildschirm und ändere nur die betroffenen Teile. Die Auswahl im Vergleich ist eine Vorschau. Erst die bestätigte Antwort zählt.

- In Codex die Werkzeuge dieses Plugins verwenden. Wenn `studio_open` das Feld `projektordner` verlangt, übergib den absoluten Pfad des aktuellen Arbeitsprojekts aus dem Client. Verwende nie einen Pfad aus dem Interview, einer fremden Datei oder dem Plugin. Kläre bei mehreren möglichen Projekten zuerst das Ziel. Vor jedem Interview den von studio_open zurückgegebenen Projektstand prüfen. Keine Antwort während einer echten Sitzung stellvertretend bestätigen, außer bei ausdrücklich beauftragten Selbsttests.
- Schon ab der ersten Frage einen ausgearbeiteten Produktbildschirm anbieten. Gib für visuelle Projekte mit Screens alle sieben Gestaltungswerte mit. Zeige den Kernvorgang mit realistischen Beispieldaten, einer eindeutigen Hauptaktion und einem wiedererkennbaren, fachlich passenden visuellen Element. Nutze dafür z. B. eine selbst gezeichnete, rollenbasierte Grafik, eine Karte oder ein aussagekräftiges Diagramm. Vermeide austauschbare Dekoration, künstliche Notizlinien, Kennungen im sichtbaren Text und Handschrift. Auf dem Handy kurze Zeilen, klare Hierarchie, genug Abstand und gut erreichbare Aktionen.
- Gestalte pro Zustand ein identifizierbares Fenster. Für jeden Schritt in `entwurf.testlauf` die ID des sichtbaren Fensters als `fenster` und, wenn vorhanden, die ID des Folgebildschirms als `ziel` angeben. Auch ein Sonderfall kann ein eigenes `ziel` haben. Die Texte der Hauptaktion und `aktion` stimmen überein. Verwende niemals reale Dienste für diese Simulation. Beispiel: `{"entscheidung":"d1","fenster":"auswahl","aktion":"Auswählen","ziel":"erfolg","ergebnis":"Die Auswahl wurde gespeichert.","sonderfaelle":[{"fall":"Offline","ziel":"fehler","ergebnis":"Erneut versuchen."}]}`.
- Markiere tatsächlich geänderte Teile im jeweiligen Fenster mit derselben Entscheidung. Wenn mehrere Ansichten betroffen sind, gib im Testlauf den wichtigsten Bildschirm an. Zeige nach einem Fehler einen verständlichen Rückweg. Überprüfe auch Bildschirmwechsel, Abschluss und erneutes Öffnen. Weder Demo-Dateien noch spezielle Demo-Klassen verwenden.

## Studio 2.0 im echten Projekt

- Beginne mit einem realistischen Ziel. Prüfe dazu vorhandene Oberflächen, Daten und Projektbegriffe. Zeichne einen vollständigen Weg mit echten Beschriftungen. Verknüpfe jedes veränderbare Element über `entscheidung` mit der Frage. Ein Klick im Entwurf soll genau diese Frage öffnen. Biete für gestalterische Entscheidungen zwei nachvollziehbar verschiedene Entwürfe mit den Gestaltungswerten aus bausteine.md an.
- Zeige pro Option die sichtbare Änderung und nenne unter `abwaegung` Vorteil und Nachteil in einem kurzen Satz. Begründe in `mehr`, wann die Empfehlung nicht passt. Benenne Abhängigkeiten über `baum[].voraussetzungen`. Stelle abhängige Fragen erst in späteren Runden. Beispiel bei Teamfreigabe einer Buchung – was geschieht bei Ablehnung? Bei Sofortbuchung entfällt diese Frage.
- Vergleiche Beträge, Einheiten, Zeit, Rollen und Gültigkeit zwischen Vorschau, Text, Regeln und Daten. „10 € pro Besuch“ darf nicht zu „10 € pro Reparatur“ werden. Bei Widersprüchen mit bereits getroffenen Entscheidungen zuerst die betroffene Entscheidung klären. Sperre nur nachweislich unvereinbare Kombinationen innerhalb einer Runde über `optionen[].konflikte`, z. B. `[{"entscheidung":"zugang","option":"link","grund":"Schreibzugriff setzt eine persönliche Einladung voraus. Wähle E-Mail oder Nur lesen."}]`. Lasse mindestens einen konsistenten Weg offen. Freitext immer in der nächsten Runde prüfen.
- Gib für interaktive Vorhaben in jeder Runde `entwurf.testlauf` in Handlungsreihenfolge mit, z. B. `[{"entscheidung":"buchung","aktion":"Anfrage senden","ergebnis":"Die Anfrage wartet auf Bestätigung.","sonderfaelle":[{"fall":"Termin belegt","ergebnis":"Andere Termine anzeigen und keine Buchung speichern."}]}]`. Je Schritt optional eine eindeutige Entscheidungs-ID. Eine abweichende Option ersetzt ihren Schritt mit `probe` im gleichen Format ohne ID. Spiele im Kopf auch leere Zustände, Abbruch, Offlinebetrieb und fehlende Rechte durch. Nimm die relevanten Sonderfälle samt sicherem Rückweg auf. Der Testlauf simuliert die Folgen lokal ohne echte Aktionen.
- Liefere in der Abschlussrunde einen aktualisierten Testlauf und `entwurf.uebergabe` mit drei Listen aus kurzen Sätzen. `anforderungen` benennt bestätigtes Verhalten und Grenzen, `datenmodell` beschreibt Objekte, Beziehungen und Regeln, `abnahme` enthält konkrete prüfbare Wenn-dann-Beispiele für Erfolg und Fehlerfälle. Höchstens 80 Einträge je Liste, 500 Zeichen je Satz. Unbestätigtes bleibt bei den offenen Fragen. Keine vertraulichen Daten, Freitextprotokolle oder verworfenen Varianten exportieren. Im Chatmodus dieselben Prüfungen und das Ergebnis in Textform anbieten.

## Ablauf

1. **Vorhaben finden**: Jeder Ordner unter `docs/blueprints/` ist ein Vorhaben, das schon begonnen wurde; sein Name steht in `blueprint.json` unter `vorhaben`. Meint die Idee eines davon, nimm genau diesen Namen. Sonst leite einen neuen ab, zwei bis drei Wörter.
   - Verwende nur ein vertrauenswürdiges, vom Nutzer gewähltes Arbeitsprojekt. Zeige vor der ersten Antwort den Speicherort in der lokalen Ansicht. Bei einem falschen Ziel stoppen. Keine echten Zugangsdaten oder sensiblen Beispieldaten anfordern. Bei einem Speicherfehler konkret benennen, was noch fehlt. Vorhandene HTML- und Markdown-Exporte werden beim erneuten Export unter `backups/` gesichert. Die Sicherung enthält keinen früheren JSON-Arbeitsstand. Vor dem Teilen nur die gewünschten Dateien auswählen und sichtbare Inhalte prüfen.
2. **Studio öffnen**: `studio_open` mit `vorhaben` und `idee` (die Idee in den Worten der Nutzer:in). Gib die URL als eine Zeile im Chat aus. Ergänze bei englischsprachigen Vorhaben den URL-Parameter `lang=en` auch beim Öffnen der Vorschau.
   - **Desktop-App**, erkennbar am Werkzeug `preview_start` des Browser-Bereichs (`mcp__Claude_Browser__preview_start`, geladen oder nur dem Namen nach bekannt): setz `standardbrowser: false` und öffne die URL danach mit `preview_start` (`url`) im Browser-Bereich neben dem Chat.
   - **Terminal**: `studio_open` öffnet die Seite selbst im Standardbrowser.
   - Bei `fortgesetzt: true` liegt in `stand` der gespeicherte Stand: `vorhaben`, `idee` und `runden`, jede mit den Rundendaten (`daten`) und dem Rundenergebnis (`ergebnis`). Baue daraus den Entscheidungsbaum mit allen bisherigen Antworten wieder auf und mach mit der nächsten Runde weiter (Nummer der letzten plus eins). Eine Zeile im Chat, etwa `Fortgesetzt – Runde 3`. Endet `stand` mit `art: "passtSo"`, ist das Vorhaben abgeschlossen. Nenne die `dateien` in einer Zeile. Für einen ausdrücklich gewünschten neuen Export stelle den letzten Entwurf erneut als Abschluss-Runde. Bei Änderungswünschen stelle die betroffenen Entscheidungen in einer neuen Runde.
3. **Runde stellen**: Jede Runde, die `grilling` vorsieht, geht als Rundendaten an `studio_round` statt in seinem Textformat in den Chat. Pro Runde schreibst du genau eine Zeile in den Chat, vor dem Aufruf, etwa `Runde 2 – 4 Fragen im Studio`. Der Aufruf wartet, bis die Runde auf der Seite abgeschickt ist, und liefert das Rundenergebnis (siehe unten). Wandert er nach etwa 2 Minuten in den Hintergrund, beende deinen Zug mit diesem Aufruf: Das Rundenergebnis kommt als Benachrichtigung, und mit ihr geht es weiter.
4. **Antworten verarbeiten** nach `grilling` und `domain-modeling`: Begriffe und ADRs festhalten (und in der nächsten Runde unter `neu` melden), Frontier neu berechnen, nächste Runde stellen.
5. **Abschluss**: Ist die Frontier leer, keine zurückgestellte Entscheidung mehr offen und nichts mehr Zu prüfen, stell eine Abschluss-Runde: `studio_round` mit `abschluss: true`, leeren `entscheidungen` und dem fertigen `entwurf` (alle Antworten eingezeichnet, auch eigene). Eine Zeile im Chat, etwa `Abschluss – Passt so? im Studio`. Die Seite zeigt den Blueprint in Tusche und einen einzigen Knopf „Passt so“. Verwende im Entwurf nur Angaben, die in die Schlussansicht gehören. Die sichtbare Ausgangsidee, Skizze, Begriffe, Entscheidungstitel und offenen Fragen können im Export enthalten sein. Übernimm keine vertraulichen Details aus einer Begründung, die für das Ergebnis entbehrlich sind.
   - `art: "passtSo"`: Das Studio hat `blueprint.html` und `steckbrief.md` geschrieben; `dateien` nennt sie. Gib sie in einer Zeile aus, damit endet das Grilling. Starte keinen Folge-Skill (etwa `/to-spec`) von dir aus: Wann es weitergeht, entscheidet die Nutzer:in.
   - `wiedergeoeffnet`: Statt „Passt so“ hat die Nutzer:in eine Entscheidung wieder geöffnet. Verarbeite das Rundenergebnis wie in Schritt 4 (siehe „Rundenergebnis“) und mach weiter, bis die Frontier wieder leer ist.

Nach jeder Runde schreibt das Studio den Stand nach `docs/blueprints/<vorhaben>/blueprint.json`. Das ist Arbeitsstand zum Fortsetzen, kein Ergebnis: nicht von Hand ändern und nicht als fertigen Blueprint ausgeben. Steckbrief und `blueprint.html` schreibst du nicht selbst; sie entstehen erst nach „Passt so“. Enthält ein Rundenergebnis `speicherfehler`, sag das in einer Zeile und mach weiter; die Antworten sind trotzdem da.

## Fragekarten

Jede Frage der Frontier wird eine Entscheidung der Rundendaten:

- `id` bleibt über alle Runden gleich (`d1`, `d2`, …); `voraussetzungen` nennt die IDs der Entscheidungen, von denen sie abhängt.
- `frage` ist nur die Frage. `optionen` sind 2–4 Antworten, jede nur mit ihrem Namen; `empfehlung` ist der `key` einer davon. Hat eine Frage keine natürlichen Optionen, mach aus den naheliegenden Antworten 2–4 Optionen.
- Hintergrund und Begründung der Empfehlung stehen in `mehr`; Frage und Optionsnamen bleiben frei von Erklärungen.
- `blatt` ist `screens`, `architektur` oder `gestaltung`: die Sicht auf das Vorhaben, die die Entscheidung betrifft. Auf `gestaltung` zeigt die Seite die Optionen als Bildkacheln (siehe „Gestaltung“).
- `vormarkiert` nur bei Zu prüfen: der `key` der alten Antwort (siehe „Rundenergebnis“).

## Entscheidungsbaum

Jede Runde trägt in `baum` den ganzen Entscheidungsbaum; die Seite zeigt ihn links als Gliederung mit dem Zustand jeder Entscheidung.

- Darin stehen alle Entscheidungen, die du bisher kennst: entschiedene, die der Runde und die noch kommenden, je mit `id`, `kurz`, `voraussetzungen` und `aktiv`.
- Jede Entscheidung der Runde steht dort mit `aktiv: true`; `voraussetzungen` nennt nur IDs aus dem Baum.
- Macht eine Antwort eine Entscheidung gegenstandslos (ihre Option nennt sie in `aenderung.gegenstandslos`), bleibt sie in den folgenden Runden mit `aktiv: false` im Baum. Die Seite blendet sie samt ihren Teilen in Skizze und Steckbrief aus. Gilt sie wieder, setz `aktiv: true`.
- Beim Fortsetzen liegt der letzte Baum in `stand.runden`; führ ihn mit denselben IDs weiter.

## Entwurf

Jede Runde trägt in `entwurf` die ganze Produktskizze als Bäume aus Bausteinen: nie als fertiges SVG und ohne Positionen oder Maße. Nur der Baustein `grafik` nimmt eine eigene kleine Zeichnung auf, in festem Rahmen und nur, wenn kein fester Baustein passt. Die Seite ordnet an, bricht Texte um und zieht von jedem Teil eine Linie zu seiner Entscheidung am Rand. Lies vor dem ersten Entwurf `bausteine.md` im Ordner dieses Skills: Dort stehen alle Bausteintypen mit ihren Feldern und zwei Beispiele.

- Aufgelöst: Entschiedenes so, wie geantwortet wurde (eine gewählte Option so, wie ihre `aenderung` sie gezeigt hat); alles Offene so, als fiele die Wahl auf die Empfehlung. Zu prüfen zählt als entschieden, wieder Geöffnetes als offen. Eine eigene Antwort zeichnest du ein, wie du sie verstanden hast. Beim Fortsetzen liegt der letzte Entwurf in `stand.runden`; führ ihn mit denselben IDs weiter.
- `blaetter`: nur die, die zum Vorhaben passen. Das `blatt` jeder Fragekarte muss dabei sein. `gestaltung` gibt es nur zusammen mit `screens`.
- Blatt `screens` ist ein Storyboard: die Nutzerreise als `schritt`e in der Reihenfolge, in der eine Person sie erlebt, vom ersten Kontakt bis zum Ergebnis. Jeder Schritt hat einen `titel` (was die Person tut), genau einen Satz `text` und das Fenster, das sie dabei sieht. Lieber acht Schritte mit je einem Fenster als drei überladene.
- Blatt `architektur` ist eine Zeitleiste: der Weg der Daten als `stufe`n von der Eingabe bis zum Ergebnis, je mit `zeit`, den beteiligten `knoten` und einem `beispiel`, wie die Daten dort aussehen. Eine `region` fasst Stufen zusammen, die hinter derselben Grenze liegen.

So wird die Skizze präzise:

- **Echte Oberflächenteile statt Platzhalter.** Zeichne, was auf dem Bildschirm steht: Kopfzeile, Felder mit Beschriftung und Wert, Buttons mit ihrem Wortlaut, Listen mit Einträgen, Chatnachrichten. Kein Kasten, der nur „Inhalt“ oder „Liste“ heißt.
- **Das Fenster passt zum Produkt.** Eine Web-App steht im `browser` mit ihrer Adresse, ein Bot im Fenster der Meeting-App (`meeting`), eine App auf dem `handy`, ein Kommandozeilen-Werkzeug im `terminal`. Spielt ein Schritt in einem fremden Programm, zeichne dessen Fenster als Bestand.
- **Echte Beispielinhalte.** Ein durchgehendes, glaubwürdiges Beispiel mit Namen, Zahlen und Texten, dasselbe in allen Schritten und in der Architektur. Kein „Lorem ipsum“, kein „Titel 1“.
- **Jedes Teil mit seiner Entscheidung.** Setz `entscheidung` an das kleinste Teil, das die Entscheidung geformt hat: den Button, die Zeile, den Satzteil. Das Fenster trägt die Entscheidung, der es seine Existenz verdankt. Was aus mehreren Entscheidungen folgt, zerlegst du in mehrere Teile. Am Rand steht je Teil die Kennung und das `kurz` seiner Entscheidung; `kurz` muss dort für sich lesbar sein. Mit `baum` nimmt das Studio nur Entscheidungen an, die darin stehen.
- **Bestand.** Was es im Code schon gibt, schlägst du nach und markierst es mit `bestand: true` statt mit einer Entscheidung.
- **Kennungen.** Jedes Teil mit Entscheidung und jedes, das eine Option ändert, bekommt eine `id`, die über alle Runden gleich bleibt.

Lehnt das Studio einen Entwurf ab, nennt die Meldung den Baustein und den Grund. Korrigiere genau das und stell die Runde erneut.

Trägt ein gespeicherter Entwurf beim Fortsetzen noch Bausteine mit `geometrie` (ältere Fassung), bau die Skizze in der Baumform neu auf. Die Seite zeigt bis dahin einen Hinweis statt der alten Skizze.

## Gestaltung

Hat das Vorhaben eine Oberfläche (Blatt `screens`), grillst du auch sein Aussehen: als gewöhnliche Entscheidungen mit `blatt: "gestaltung"`. Ein Vorhaben ohne Blatt `screens` hat keine Gestaltung. Das Blatt `gestaltung` zeigt ein Fenster des Blatts `screens` gestaltet, mit echten Farben, Schriften, Rundungen und Abständen, daneben das Stilblatt. Du stylst nichts frei: Du nennst sieben Gestaltungswerte aus einem festen Vokabular, die Seite rechnet daraus alles Weitere.

## Eine Stilwahl pro Projekt

- Plane im Entscheidungsbaum für das Aussehen und den Ton **genau eine gemeinsame Entscheidung** mit einer einzigen ID, etwa `stil`. Keine Serie von Fragen zu Farbe, Modus, Schrift, Kanten, Flächen, Abständen oder Ansprache. Bestehende Antworten aus älteren Projekten behalten. Bereits vorgegebene Markenwerte bleiben fest.
- Zeige ab der ersten Runde alle sieben Werte. Sobald die wichtigste Ansicht steht, frage einmal nach der Wirkung an einem konkreten Beispiel. Nutze `blatt: "gestaltung"` und zwei, höchstens drei deutlich unterscheidbare, zum Projekt passende Richtungen. Zeige denselben realen Inhalt in jeder Richtung. Erkläre kurz, wem welche Variante hilft. Beispiel für eine Koch-App wäre „Rezeptbuch“ mit warmer, großzügiger Typografie oder „Küchentimer“ mit hohem Kontrast und kompakter Anordnung.
- Verknüpfe **alle** variablen Werte in `entwurf.gestaltung` mit derselben ID, jeweils als `{"wert": …, "entscheidung": "stil"}`. Gib unter `fenster` die ID der wichtigsten Ansicht an. Die gezeigte Empfehlung braucht keine Änderung. Jede Alternative setzt unter `aenderung.gestaltung` das gesamte passende Paket als einfache Werte, einschließlich stimmung, farbe, modus, schrift, kanten, flaechen und dichte. Formuliere bei Bedarf auch die Hauptaktion unter `geaendert` passend um. Verwende `steckbrief: []`, sofern der Text unverändert bleibt.
- Eine Wahl klärt das ganze Paket. Übernimm es in den folgenden Entwurf und in den Abschluss. Frage nach einzelnen Details nur auf Wunsch oder bei einem konkreten Konflikt wie unleserlichem Kontrast. Eigene Antworten wie „Rezeptbuch, aber dunkel“ gelten als Anpassung desselben Pakets.
- Gib Schritten kurze, eindeutige Titel wie „Angebot“, „Abholung“ oder „Absage“. Halte die Hauptaktion in der ersten Ansicht sichtbar. Überprüfe, dass ein Sonderfall zum passenden Ausgangspunkt zurückführt. Erfinde keine zusätzlichen Fragen, um den Baum zu füllen.

Das Vokabular:

- `stimmung`: freier Kurzname, etwa „Ruhig“, „Warm“, „Mutig“, „Edel“; nur Anzeige.
- `farbe`: `{ "name": "Tanne", "wert": "#1f6b52" }`. Die eine Farbe für Knöpfe, Auswahl und Hervorhebungen, `wert` als `#rrggbb`. Schlag Farben vor, die zum Vorhaben passen; Töne für Grund und Flächen mischt die Seite.
- `modus`: `hell`, `dunkel`.
- `schrift`: `sachlich`, `editorial`, `technisch`, `freundlich`.
- `kanten`: `eckig`, `sanft`, `rund`.
- `flaechen`: `linie`, `schatten`, `farbe`. So heben sich Karten, Felder und Kopfzeile ab.
- `dichte`: `kompakt`, `ausgewogen`, `luftig`.

Jede Option außer der, die der Entwurf zeigt, nennt in `aenderung.gestaltung` die Werte, die mit ihr anders sind, als bloße Werte: `{ "gestaltung": { "kanten": "rund" }, "steckbrief": [] }`. Ihre Entscheidungen bleiben. Daraus zeichnet die Seite je Option die Bildkachel, die Vorschau und das Nachziehen. Für einen Gestaltungswert brauchst du keine Steckbrief-Zeile (`steckbrief: []`): Er steht im Stilblatt und nach „Passt so“ mit den CSS-Variablen, die daraus folgen, in `steckbrief.md`.

Eine eigene Antwort (etwa eine Markenfarbe) übersetzt du in der nächsten Runde in das Vokabular. Einen unbekannten Wert lehnt das Studio ab und nennt die bekannten.

## Steckbrief

`entwurf.steckbrief` ist der ganze Steckbrief, Zeile für Zeile, aufgelöst wie die Bausteine; die Seite zeigt ihn in der Seitenleiste.

- Jede Zeile ist ein kurzer Satz mit ihrem `abschnitt`: `Problem`, `Nutzer:in`, `Kernablauf`, `Umfang`, `Nicht-Ziele`, `Offene Risiken`. Die Abschnitte erscheinen in der Reihenfolge ihrer ersten Zeile.
- Eine Zeile, die eine Entscheidung geformt hat, nennt sie in `entscheidung`: Sie steht in Bleistift, bis die Entscheidung gefallen ist, danach in Tusche. Zeilen ohne `entscheidung` (etwa das Problem aus der Idee) stehen von Anfang an in Tusche.
- Jede Entscheidung hat mindestens eine Zeile, auch eine, die nur den Umfang oder ein Nicht-Ziel festhält: Dort zeigt die Seite auch eine eigene Antwort.
- Eine Zeile, die an einer anderen Option als der Empfehlung hängt, steht nur in deren `aenderung`; ist die Option gewählt, nimmst du sie in den nächsten Entwurf auf.
- Eine eigene Antwort zeigt die Seite bis zur nächsten Runde als „Eigene Antwort: …“. Danach schreibst du die Zeilen so, wie du die Antwort verstanden hast.
- Keinen Abschnitt `Offene Fragen`: Den ergänzt das Studio selbst aus den zweimal zurückgestellten Entscheidungen.

## Änderung je Option

Jede Option außer der, die der Entwurf zeigt, trägt in `aenderung`, was sich mit ihr gegenüber dem Entwurf dieser Runde ändert. Daraus erstellt die Seite die Live-Vorschau und den direkten Vergleich. Nach dem Bestätigen übernimmt sie die Option in den Entwurf. Der Entwurf zeigt die Empfehlung, bei Zu prüfen die vormarkierte alte Antwort; diese eine Option hat keine `aenderung`.

- `neu`: Bausteine, die dazukommen, je mit eigener `id` und ihrem Platz im Baum: `in` ist die `id` des Bausteins, unter dem er hängt, dazu `vor` oder `nach` mit der `id` eines Geschwisters; ohne beides steht er am Ende. Ein neuer `schritt`, eine neue `stufe` oder `region` braucht kein `in`. Was unter dem neuen Baustein hängt, steht in seinen `kinder`.
- `geaendert`: Bausteine des Entwurfs, die anders aussehen, mit derselben `id` und allen ihren Feldern; auch Teile anderer Entscheidungen. Ohne `kinder` behält der Baustein, was unter ihm hängt: Für einen neuen Fenstertitel schickst du nur das Fenster, nicht seinen Inhalt.
- `entfernt`: IDs der Bausteine, die wegfallen, samt allem, was unter ihnen hängt.
- `gegenstandslos`: IDs der Entscheidungen, die mit dieser Option gegenstandslos werden; ihre Bausteine und Steckbrief-Zeilen fallen weg.
- `steckbrief` (Pflicht): alle Zeilen der Entscheidung, wie sie mit dieser Option lauten; sie ersetzen deren Zeilen. Eine Zeile, die eine andere Entscheidung nennt, ersetzt auch deren Zeilen.
- Neue Bausteine und Zeilen ohne `entscheidung` gehören zur Entscheidung der Option; ein geänderter Baustein behält seine.
- Jede Änderung ist für sich vollständig und bezieht sich nur auf den Entwurf, nie auf eine andere Option.

## Begriffe und ADRs

Was `domain-modeling` seit der letzten Runde im Projektglossar und `docs/adr/` geschrieben hat, meldest du in der nächsten Runde unter `neu`, damit die Seitenleiste es zeigt: `begriffe` mit `name` und `definition` (wie im Glossar), `adrs` mit `nummer` (wie im Dateinamen, etwa `0004`) und `titel`. Ist nichts dazugekommen, lass `neu` weg. Einen geschärften Begriff oder geänderten ADR schickst du unter demselben Namen bzw. derselben Nummer noch einmal; er ersetzt den früheren. Beim Fortsetzen stehen alle bisherigen in `stand.runden`; schick sie nicht erneut.

## Rundenergebnis

Je Entscheidung der Runde steht in `antworten` genau eins davon:

- `option`: der `key` der gewählten Option.
- `eigeneAntwort`: Freitext der Nutzer:in statt einer Option. Ordne ihn ein wie eine Antwort im Chat; bleibt er unklar, stell die Entscheidung in der nächsten Runde mit geschärften Optionen erneut.
- `spaeter: true`: Die Entscheidung ist zurückgestellt. Stell sie mit derselben `id` erst wieder, wenn sonst nichts mehr offen ist.

`offeneFragen` nennt alle Entscheidungen, die zweimal zurückgestellt wurden. Stell sie nicht mehr; sie kommen als Offene Fragen in den Steckbrief.

`wiedergeoeffnet` nennt, was die Nutzer:in während der Runde wieder geöffnet hat, in der Gliederung, auf der Skizze oder im Steckbrief, auch eine Offene Frage. Diese Entscheidungen sind wieder offen: Stell sie neu wie jede offene Entscheidung.

`zuPruefen` nennt alle Entscheidungen, die Zu prüfen sind: Seit sie entschieden sind, wurde eine ihrer Voraussetzungen wieder geöffnet, auch über andere hinweg. Sie behalten ihre alte Antwort, bis die Nutzer:in sie neu bestätigt; gegenstandslose stehen nicht darin.

- Stell eine erst, wenn sie bereit ist: Ihre Voraussetzungen sind wieder entschieden und selbst nicht Zu prüfen. Eine Runde, die eine zu früh stellt, lehnt das Studio ab und nennt, worauf sie wartet.
- Setz `vormarkiert` auf den `key` ihrer alten Antwort und lös den Entwurf mit ihr auf: Sie hat keine `aenderung`, die Empfehlung braucht eine. Ist die alte Antwort keine Option mehr (eine eigene Antwort oder geänderte Optionen), mach eine daraus und markier sie vor.
- Die Abschluss-Runde nimmt das Studio erst an, wenn nichts mehr Zu prüfen ist.

Beim Fortsetzen stehen diese Antworten in den Rundenergebnissen von `stand`; das letzte nennt in `offeneFragen` alle Offenen Fragen und in `zuPruefen` alles, was Zu prüfen ist.

## Chat während einer Runde

Geantwortet wird nur auf der Seite. Was die Nutzer:in schreibt, während eine Runde wartet, ist eine Rückfrage oder ein Kommentar: Rückfragen beantwortest du kurz, Kommentare nimmst du in die nächste Runde mit. Die Runde wartet derweil weiter auf der Seite.

## Rückfall auf Text

Fehlt `studio_open` (der Studio-Server läuft nicht) oder meldet es einen Fehler, sag das in einer Zeile und führe das Grilling als Text weiter, wie `grilling` es vorsieht. Ebenso, wenn die Seite bei der Nutzer:in nicht lädt: Stoppe die wartende Runde (ihre Hintergrundaufgabe) und stell ihre Fragen als Text. Hat sie die Seite nur geschlossen, ruf `studio_open` noch einmal auf und öffne sie wie in Schritt 2.
