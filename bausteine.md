# Bausteine der Produktskizze

Die Produktskizze ist ein Baum aus Bausteinen. Kein Baustein hat Position oder Größe: Die Seite ordnet an, bricht Texte um und zieht von jedem Teil eine Linie zu seiner Entscheidung am Rand. Du beschreibst nur, was zu sehen ist und was worin steckt.

Jeder Baustein ist ein Objekt mit `typ` und den Feldern seines Typs (in Klammern, Pflichtfelder fett). Dazu kann jeder tragen:

- `id`: Kennung, über alle Runden gleich. Gib sie jedem Teil, das eine Entscheidung nennt oder das eine Option ändern könnte. Ohne `id` vergibt das Studio eine aus dem Platz im Baum (etwa `start/fenster1/stapel1`); die steht danach im Stand und bleibt.
- `entscheidung`: ID der Entscheidung, die den Teil geformt hat. Er steht in Bleistift, bis sie gefallen ist, danach in Tusche. Was darunter hängt und selbst keine nennt, steht genauso.
- `bestand: true`: Den Teil gibt es im Code schon. Nie zusammen mit `entscheidung`.
- `kinder`: was darin steckt, in Lesereihenfolge. Nur bei Typen, die unten „enthält“ nennen.

Ein Feld, das der Typ nicht kennt, lehnt das Studio ab und nennt die erlaubten.

## Aufbau der Blätter

Oben im Baum stehen nur diese drei. Ihr Typ bestimmt das Blatt.

- `schritt` (**titel**, **text**, breit): ein Schritt der Nutzerreise auf dem Blatt `screens`. `titel` sagt, was die Person tut, `text` ist genau ein Satz dazu. Enthält die Fenster dieses Schritts, meist eins. `breit: true` für die Hauptansicht, die Platz braucht. Gibt es den ganzen Schritt nur wegen einer Entscheidung, nennt er sie selbst.
- `stufe` (zeit): eine Stufe der Zeitleiste auf dem Blatt `architektur`. `zeit` sagt, wann sie dran ist (`0 s`, `+2 s`, `live`, `bleibt`). Enthält `knoten` und `beispiel`.
- `region` (**titel**, zusatz): Grenze um mehrere Stufen, etwa `EU-Region` oder ein fremdes System. Enthält nur `stufe`.

## Rahmen

- `fenster` (art, adresse, titel, zusatz): der Rahmen einer Ansicht. `art` passt zum Produkt: `browser` (Web-App, mit `adresse`; `titel` ist der Tab), `app` (Desktop-Programm), `handy`, `meeting` (Fenster einer Meeting-App, `zusatz` nennt die App), `terminal`. Enthält alles Weitere.
- `dokument` (**titel**, zusatz): Vorschau eines Dokuments, etwa ein Export. Enthält Abschnitte und Text.
- `ausschnitt` (**titel**): ein vergrößerter Teil einer Ansicht; mehrere nebeneinander zeigen Stufen oder Zustände. Enthält alles Weitere.
- `karte` (titel, kennzahl, zusatz): hervorgehobener Kasten, etwa ein Tarif mit `kennzahl: "29 €"` und `zusatz: "im Monat"`. Enthält alles Weitere.

## Anordnung

- `kopfzeile` (marke, titel): Kopf einer App. `marke` ist der Produktname mit Logo, `titel` der Name der Ansicht. Enthält, was daneben steht: Chips, Avatare, Buttons.
- `stapel`: untereinander. Enthält alles Weitere.
- `reihe` (verteilt): nebeneinander, bricht bei Platzmangel um. `verteilt: true` schiebt Anfang und Ende auseinander.
- `spalten`: Spalten, die schmal untereinander rutschen. Jedes Kind ist eine Spalte.
- `teilung`: Hauptfläche und Seitenleiste. Genau zwei Kinder; schmal stehen sie untereinander. Eine Meeting-App ist eine `teilung` aus `kacheln` und `chat`, eine Seitenleiste zum Bearbeiten ein `stapel` als zweites Kind.
- `abschnitt` (**titel**, zusatz): Gruppe mit kleiner Überschrift. Enthält alles Weitere.
- `abstand`: schiebt in einer `kopfzeile` oder `reihe` alles Folgende nach rechts.
- `trenner` (text): Trennlinie, optional mit Wort in der Mitte.

## Text

- `ueberschrift` (**text**, ebene): `ebene` 1 (Seitentitel) bis 4 (kleine Rubrik), Standard 2.
- `text` (**text**, leise): Fließtext. `text` darf eine Liste sein, in der einzelne Satzteile ihre eigene Entscheidung nennen: `["Gespeichert wird ", { "text": "nur das Bild", "entscheidung": "d20" }, "."]`.
- `meta` (**text**): kleine Zusatzangabe in Monospace (Zeit, Größe, Hinweis). Satzteile wie bei `text`.
- `punkt` (**text**, symbol, wer): Aufzählungspunkt mit Symbol, Standard `haken`. `wer` stellt einen Namen voran.
- `zitat` (**text**, wer, zeit): wörtliche Rede.
- `verweis` (**text**): Link oder Adresse.
- `code` (**text**): Befehl oder Ausgabe in Monospace; Zeilenumbrüche bleiben.

## Bedienung

- `feld` (beschriftung, wert, platzhalter, symbol, mehrzeilig, schreibmarke): Eingabefeld. Braucht `wert` (ausgefüllt) oder `platzhalter`. `schreibmarke: true`, wenn gerade getippt wird.
- `button` (text, symbol, betont, leise, klein): Braucht `text` oder `symbol`. `betont: true` für die Hauptaktion der Ansicht, `leise: true` für Nebensachen.
- `chip` (**text**, symbol, live): kleine Marke für Status oder Quelle. `live: true` setzt einen Punkt davor.
- `schalter` (**text**, an): an oder aus.
- `umschalter` (**werte**, aktiv): zwei bis fünf Wahlmöglichkeiten nebeneinander, eine `aktiv`.
- `reiter` (**werte**, aktiv): Reiter einer Ansicht.
- `zoomleiste` (**werte**, aktiv): Stufen zwischen Minus und Plus.
- `fortschritt` (**anteil**, text, zusatz): Balken, `anteil` von 0 bis 1; `text` links, `zusatz` rechts darüber.
- `menue`: aufgeklapptes Menü. Enthält nur `menuepunkt`.
- `menuepunkt` (**text**, symbol): Eintrag eines `menue`.
- `auswahl` (**wert**, beschriftung, werte): Auswahlliste; `wert` ist das Gewählte. Mit `werte` ist sie aufgeklappt und zeigt alle Möglichkeiten, `wert` muss dann eine davon sein.
- `datumswahl` (**monat**, tag, beschriftung, platzhalter): Datumsfeld mit aufgeklapptem Monat. `monat` in der Form `2026-10`, `tag` ist der gewählte Tag; ohne `tag` steht `platzhalter` im Feld.
- `regler` (**anteil**, text, zusatz): Schieberegler, `anteil` von 0 bis 1; `text` ist sein Name, `zusatz` der eingestellte Wert.
- `dialog` (**titel**, text): Dialogfenster über abgedunkelter Fläche, direkt im `fenster` hinter dem übrigen Inhalt. Enthält Felder und am Ende eine `reihe` mit den Buttons.
- `hinweis` (**text**, titel, status, aktion): Hinweisleiste. `status` ist `info` (Standard), `erfolg`, `warnung` oder `fehler`; `aktion` ist ein Symbol am rechten Rand, etwa `kreuz`. Direkt im `fenster` reicht sie von Rand zu Rand.
- `leerzustand` (**titel**, text, symbol, figur): leerer Zustand einer Ansicht: Symbol oder Illustration (`figur`), Titel, ein Satz. Enthält die Aktion, die weiterhilft, meist ein `button`.

Ein Suchfeld ist ein `feld` mit `symbol: "suche"` und `platzhalter`.

## Navigation

- `navigation`: Seitenleiste mit den Bereichen einer App, als erstes Kind einer `teilung`; auf dem Handy wird sie zur Reihe über dem Inhalt. Enthält `gruppe` und `ziel`.
- `gruppe` (**titel**): Gruppe mit Überschrift in einer `navigation`. Enthält nur `ziel`.
- `ziel` (**text**, symbol, zusatz, markiert): ein Bereich, zu dem man wechselt. `markiert: true` ist der, in dem man gerade ist; `zusatz` ist ein Zähler.
- `fussleiste`: Leiste unten in einer Handy-App, als letztes Kind des `fenster`; am Desktop steht sie als Reihe unter der Kopfzeile. Enthält zwei bis fünf `ziel`, jedes mit `symbol`.
- `brotkruemel` (**werte**): der Weg zur Ansicht, von oben nach unten; der letzte Wert ist die Ansicht selbst.
- `schrittfolge` (**werte**, aktiv): Schritt-Anzeige eines Ablaufs in mehreren Schritten; `aktiv` ist der laufende, die davor sind erledigt.

## Inhalte

- `marke` (**text**): Produktname mit Logo, wo keine `kopfzeile` steht.
- `avatar` (**text**, name): Person als Kreis; `text` sind die Initialen.
- `avatare` (**namen**, text): bis zu vier überlappende Initialen und eine Angabe wie `12 Helfende`.
- `liste`: Zeilen untereinander. Enthält nur `eintrag`.
- `eintrag` (**titel**, zusatz, symbol, aktion): Zeile einer `liste`. `aktion` ist ein Symbol am rechten Rand, etwa `mehr` für weitere Aktionen.
- `tabelle` (**kopf**, **zeilen**): `kopf` sind die Spaltentitel, `zeilen` Listen gleicher Länge.
- `ablage` (**titel**, zusatz): Fläche, auf die man Dateien zieht.
- `datei` (**titel**, zusatz, symbol, anteil): eine Datei; `anteil` zeigt einen Fortschritt.
- `bild` (text, symbol): Foto, Grafik oder Vorschaubild mit Unterschrift.
- `bildflaeche`: Arbeitsfläche mit Punktraster (Leinwand, Board, Karte). Ordnet `insel` im Raster; was vor den Inseln steht, liegt darüber, was danach kommt, in der Fußzeile.
- `insel` (**titel**, text, motiv, markiert, entsteht, klein): Objekt auf einer `bildflaeche` mit kleiner Illustration, Titel und Hinweis (`text`). `markiert: true` = ausgewählt, `entsteht: true` = wird gerade erzeugt, `klein: true` = nur Bild und Titel. Enthält Punkte, Zitat, Fortschritt; ein `menue` oder `chip` darin schwebt darüber (etwa `Platz frei`), ein `feld` mit `schreibmarke` zeigt ihren Titel in Bearbeitung.
- `szene` (**titel**, motiv, figur): kleine Illustration mit Unterschrift: eine Insel mit `motiv` oder eine `figur`.
- `chat` (titel, zusatz, eingabe): Chatspalte; `eingabe` ist der Platzhalter des Eingabefelds. Enthält `blase`.
- `blase` (**wer**, zeit, betont): Chatnachricht. `betont: true` für die Nachricht des Produkts selbst. Enthält `text`, `verweis`, `meta`.
- `kacheln`: Videokacheln einer Meeting-App. Enthält nur `kachel`.
- `kachel` (**name**, text, betont): Teilnehmer:in; `text` sind die Initialen, `betont: true` ist das Produkt selbst.

## Grafiken

- `diagramm` (**form**, **zahlen**, titel, zusatz, beschriftungen): `form` ist `balken`, `linie` oder `kreis`. `zahlen` sind zwei bis zwölf Beispielwerte (Kreis: höchstens sechs), `beschriftungen` ihre Namen in gleicher Zahl; `zusatz` nennt Zeitraum oder Einheit.
- `kennwert` (**titel**, **kennzahl**, zusatz, trend, zahlen): eine Kennzahl mit Namen, etwa `titel: "Umsatz"`, `kennzahl: "12.480 €"`. `zusatz` ist die Veränderung (`+8 %`), `trend` ist `auf`, `ab` oder `gleich`, `zahlen` zeichnet den Verlauf als kleine Linie. Mehrere stehen in einer `reihe`.
- `landkarte` (**orte**, aktiv): Kartenausschnitt mit nummerierten Markierungen; `orte` sind ein bis sechs Namen, `aktiv` ist der gewählte.
- `logo` (**name**, zusatz, klein): Logo des Produkts aus Name und Akzentfarbe, mit `zusatz` als Unterzeile; für Start-, Anmelde- und Abschlussseiten. In der `kopfzeile` steht stattdessen `marke`.
- `foto` (aufnahme, format, text): Platzhalter für ein Foto. `aufnahme` ist `landschaft` (Standard), `portraet`, `produkt`, `stadt`, `essen` oder `raum`; `format` ist `quer` (Standard), `hoch`, `quadrat` oder `breit`; `text` ist die Unterschrift. Für Grafiken und Vorschaubilder ohne Motiv bleibt `bild`.
- `illustration` (**figur**, text, klein): große Illustration, etwa für Begrüßung, Erfolg oder eine Fehlerseite; `text` ist die Unterschrift. Sie nimmt die Farbe des Vorhabens an.
- `grafik` (**zeichnung**, format, text): freie Grafik, nur wenn kein fester Baustein passt; siehe „Freie Grafik“ unten.

## Größere Ansichten

- `kalender` (**monat**, tag): Monatsansicht; `monat` in der Form `2026-10`, `tag` ist heute. Auf dem Handy wird sie zur Liste der Tage mit Terminen. Enthält nur `termin`.
- `termin` (**tag**, **titel**, zeit, betont): Termin in einem `kalender` am Tag `tag` des Monats.
- `kanban`: Tafel mit Spalten nebeneinander, auf dem Handy untereinander. Enthält nur `bahn`.
- `bahn` (**titel**, zusatz): Spalte einer `kanban`-Tafel; `zusatz` ist die Zahl ihrer Zettel. Enthält nur `zettel`.
- `zettel` (**titel**, zusatz, symbol, wer, markiert): Karte in einer `bahn`; `wer` sind die Initialen der zuständigen Person, `markiert: true` ist die gerade bewegte.
- `zeitstrahl`: Ereignisse untereinander an einer Linie. Enthält nur `ereignis`.
- `ereignis` (**titel**, zeit, text, symbol, betont): Punkt auf einem `zeitstrahl`; `betont: true` hebt das wichtigste hervor.
- `editor` (titel): Text-Editor mit Werkzeugleiste. Enthält den Text, der gerade geschrieben wird: `ueberschrift`, `text`, `punkt`, `zitat`.
- `abspieler` (**titel**, zusatz, anteil, zeit, video): Medien-Player für Ton; `video: true` zeigt ein Videobild mit Bedienleiste. `anteil` ist die Stelle von 0 bis 1, `zeit` etwa `1:12 / 3:40`.
- `preistabelle`: Tarife nebeneinander, auf dem Handy untereinander. Enthält nur `tarif`.
- `tarif` (**titel**, **kennzahl**, zusatz, text, betont): ein Tarif mit Preis (`kennzahl: "29 €"`, `zusatz: "im Monat"`) und einem Satz. `betont: true` für den empfohlenen. Enthält `punkt` und am Ende einen `button`.

## Architektur

- `knoten` (**titel**, symbol): ein Dienst, Speicher oder System. Enthält nur `zeile`.
- `zeile` (**text**): eine Eigenschaft eines `knoten`, meist mit eigener `entscheidung`.
- `beispiel` (**text**, symbol): die Daten, wie sie an dieser Stufe aussehen, an einem echten Beispiel.

## Freie Grafik

Nimm zuerst die festen Bausteine: Sie ordnen sich selbst an, passen sich Handy und Desktop an, und jedes Teil kennt seine Entscheidung. `grafik` ist für das, was sich nicht in Bausteine fassen lässt: ein Grundriss, ein Sitzplan, das Schema eines Geräts, eine Skizze eines Ablaufs im Raum. Nicht für Diagramme (`diagramm`), Landkarten (`landkarte`), Logos (`logo`), Fotos (`foto`) oder Oberflächenteile.

`zeichnung` ist ein SVG-Text. Die Seite zeigt ihn eingepasst in einen Rahmen mit festem Seitenverhältnis (`format`: `quer` 3:2 als Standard, `hoch` 3:4, `quadrat`, `breit` 16:9) und schneidet ab, was darüber hinausgeht. `text` ist die Unterschrift.

- Hülle: `<svg viewBox="0 0 300 200">…</svg>`; wähl die `viewBox` im Seitenverhältnis des Formats.
- Formen: `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `text`. Nur `g` enthält andere Formen, `text` nur Text.
- Farben: `fill` und `stroke` nennen eine Farbrolle oder `none`, nie eine feste Farbe. `strich` (Linien und Schrift), `leise` (Nebensächliches), `flaeche` (Grund), `mulde` (zurückgesetzte Fläche), `ton` (getönte Fläche), `akzent` (das Wichtigste). Ohne Angabe ist eine Form eine Linie in `strich` ohne Füllung, Text steht in `strich`. Die Seite setzt dahinter Bleistift, Tusche oder die Farben der Gestaltung.
- Weitere Attribute: Lage und Maße der Form als Zahlen ohne Einheit (`x`, `y`, `width`, `height`, `rx`, `ry`, `cx`, `cy`, `r`, `x1`, `y1`, `x2`, `y2`, `points`, `d`), `stroke-width` (in Bildpunkten, Standard 1,5), `stroke-linecap`, `stroke-linejoin`, `opacity`, `fill-opacity`, `stroke-opacity`, `transform` mit `translate`, `rotate`, `scale`; bei `text` dazu `text-anchor`, `font-size`, `font-weight`.
- Alles andere lehnt das Studio ab und nennt den Grund: `style`, `class`, `id`, Skripte, Ereignisse, Verweise (`href`, `url(…)`), `image`, `use`, `foreignObject`, Verläufe, Filter, Animationen, Kommentare, `<?xml …?>`. Höchstens 300 Formen und 20 000 Zeichen.

Halte die Zeichnung einfach: wenige Formen, kurze Beschriftungen, `font-size` so groß, dass sie auch im Handy-Fenster lesbar bleibt.

```json
{
  "typ": "grafik", "id": "raum", "format": "quer", "text": "Raum Berlin: sechs Plätze", "entscheidung": "d31",
  "zeichnung": "<svg viewBox=\"0 0 300 200\"><rect x=\"10\" y=\"10\" width=\"280\" height=\"180\" rx=\"6\" fill=\"mulde\"/><rect x=\"90\" y=\"70\" width=\"120\" height=\"60\" rx=\"8\" fill=\"flaeche\"/><circle cx=\"110\" cy=\"52\" r=\"9\" fill=\"akzent\" stroke=\"none\"/><circle cx=\"150\" cy=\"52\" r=\"9\"/><circle cx=\"190\" cy=\"52\" r=\"9\"/><text x=\"150\" y=\"105\" text-anchor=\"middle\" font-size=\"12\">Tisch</text></svg>"
}
```

## Feste Werte

- Motive für `insel` und `szene`: `baeume`, `kisten`, `turm`, `gruppe`, `haus`, `wegweiser`.
- Illustrationen für das Feld `figur`: `auspacken`, `lesen`, `kaffee`, `meditieren`, `schweben`, `laufen`, `springen`, `tanzen`, `hund`, `selfie`, `sitzen`, `liegen`, `spazieren`, `liebe`, `eis`, `rollschuh`, `ausruhen`, `zombie`.

### Symbole

Für die Felder `symbol` und `aktion`. Nimm das Symbol, das man an der Stelle erwartet; passt keins, lass es weg.

- Grundstock: `link`, `hochladen`, `herunterladen`, `chat`, `video`, `schloss`, `schluessel`, `stern`, `kasten`, `haken`, `kreuz`, `plus`, `minus`, `mehr`, `auge`, `welt`, `pinsel`, `stift`, `neu`, `bild`, `datei`, `ordner`, `liste`, `uhr`, `kalender`, `zusammen`, `trennen`, `text`, `zurueck`, `weiter`, `pause`, `abspielen`, `mikrofon`, `stumm`, `bot`, `ebenen`, `datenbank`, `server`, `wolke`, `code`, `person`, `personen`, `haus`, `suche`, `filter`, `zahnrad`, `glocke`, `mail`, `teilen`, `papierkorb`, `warnung`, `info`, `euro`, `zahlung`, `handy`, `blitz`.
- Richtung: `auf`, `ab`, `aufab`, `pfeillinks`, `pfeilrechts`, `pfeilhoch`, `pfeilrunter`, `extern`, `rueckgaengig`, `wiederholen`, `tauschen`, `sortieren`, `anmelden`, `abmelden`, `vergroessern`, `verkleinern`, `verschieben`, `drehen`, `trendauf`, `trendab`, `kompass`, `richtung`.
- Aktionen: `kopieren`, `zwischenablage`, `speichern`, `drucken`, `senden`, `bearbeiten`, `radierer`, `anheften`, `lesezeichen`, `herz`, `daumen`, `daumenrunter`, `flagge`, `etikett`, `etiketten`, `anhang`, `schere`, `hineinzoomen`, `herauszoomen`, `scannen`, `qrcode`, `strichcode`, `ausschalten`, `sperren`, `zauberstab`, `funkeln`, `werkzeug`, `hammer`, `archiv`, `posteingang`, `aufgabe`, `checkliste`, `stempel`.
- Zustand: `hakenkreis`, `kreuzkreis`, `pluskreis`, `achtung`, `hilfe`, `doppelhaken`, `angehakt`, `kreis`, `ladekreis`, `abzeichen`, `alarm`, `schild`, `schildhaken`, `schlossoffen`, `augezu`, `fingerabdruck`, `unendlich`.
- Oberfläche: `menue`, `mehrhoch`, `ziehen`, `raster`, `spalten`, `tabelle`, `kanban`, `seitenleiste`, `regler`, `schalter`, `vollbild`, `fenster`, `aufteilung`, `komponente`, `ablauf`, `gliederung`, `formen`, `rahmen`, `befehl`, `tastatur`.
- Technik: `terminal`, `kaefer`, `zweig`, `gabelung`, `paket`, `kiste`, `prozessor`, `festplatte`, `netzwerk`, `wlan`, `bluetooth`, `signal`, `funk`, `rss`, `webhook`, `klammern`, `variable`, `raute`, `binaer`, `stecker`, `puzzle`, `cookie`, `laptop`, `bildschirm`, `tablet`, `armbanduhr`, `maus`, `batterie`, `fernseher`.
- Medien: `kamera`, `galerie`, `musik`, `film`, `lautstaerke`, `vorspringen`, `zurueckspringen`, `stopp`, `wiederholung`, `zufall`, `untertitel`, `podcast`, `kopfhoerer`, `lautsprecher`, `videoaus`, `mikrofonaus`, `bildschirmteilen`, `tonspur`.
- Gespräch: `telefon`, `anruf`, `nachricht`, `unterhaltung`, `at`, `megafon`, `sprache`, `laecheln`, `traurig`, `feier`, `geschenk`, `hand`, `handschlag`.
- Menschen: `personplus`, `personhaken`, `personminus`, `profil`, `ausweis`, `kontakte`, `barrierefrei`, `gehirn`, `krone`, `medaille`, `pokal`, `ziel`, `rakete`, `gluehbirne`, `flamme`.
- Dokumente: `dateitext`, `dateibild`, `dateicode`, `tabellenblatt`, `dateien`, `ordneroffen`, `notiz`, `notizbuch`, `buch`, `bibliothek`, `zeitung`, `zitat`, `fett`, `kursiv`, `unterstrichen`, `durchgestrichen`, `ueberschrift`, `nummeriert`, `aufgaben`, `absatz`, `unterschrift`, `rechtschreibung`, `textmarker`, `palette`, `pipette`, `zuschneiden`, `lineal`, `zeichenfeder`, `farbeimer`.
- Zeit: `wecker`, `stoppuhr`, `sanduhr`, `verlauf`, `kalendertage`, `kalenderhaken`, `kalenderplus`.
- Geld: `dollar`, `muenzen`, `geldschein`, `geldboerse`, `sparschwein`, `quittung`, `warenkorb`, `einkaufstasche`, `geschaeft`, `prozent`, `rabatt`, `taschenrechner`, `waage`, `bank`, `aktentasche`, `gebaeude`, `fabrik`, `lieferwagen`, `lager`, `richterhammer`.
- Zahlen: `balkendiagramm`, `liniendiagramm`, `kreisdiagramm`, `flaechendiagramm`, `puls`, `tacho`, `summe`, `praesentation`.
- Orte: `ortsmarke`, `landkarte`, `route`, `wegweiser`, `flugzeug`, `zug`, `auto`, `bus`, `fahrrad`, `schiff`, `anker`, `koffer`, `bett`, `zelt`, `berg`, `tankstelle`, `parkplatz`, `schule`, `krankenhaus`, `burg`, `tuer`.
- Natur: `sonne`, `mond`, `regen`, `schnee`, `wind`, `thermometer`, `tropfen`, `blatt`, `blume`, `spross`, `baum`, `pfote`, `hund`, `katze`, `vogel`, `fisch`, `recycling`, `erde`.
- Alltag: `kaffee`, `besteck`, `pizza`, `apfel`, `kuchen`, `wein`, `bier`, `kochtopf`, `eis`, `sofa`, `lampe`, `badewanne`, `waschmaschine`, `hemd`, `brille`, `regenschirm`, `herzschlag`, `pille`, `spritze`, `stethoskop`, `pflaster`, `hantel`, `fussspuren`, `spiel`, `wuerfel`, `gitarre`, `theater`, `eintrittskarte`, `abschluss`, `mikroskop`, `kolben`, `atom`, `teleskop`.

## Beispiel

Ein Schritt mit seinem Fenster; jedes Teil nennt die Entscheidung, die es geformt hat.

```json
{
  "typ": "schritt",
  "id": "start",
  "titel": "Termin anfragen",
  "text": "Eine Besucherin gibt an, was sie zur Reparatur mitbringt.",
  "kinder": [
    {
      "typ": "fenster", "id": "w_start", "art": "browser", "adresse": "example.org", "entscheidung": "d24",
      "kinder": [
        { "typ": "kopfzeile", "marke": "Werkstatt", "kinder": [{ "typ": "abstand" }, { "typ": "avatar", "text": "LA", "entscheidung": "d23" }] },
        {
          "typ": "stapel",
          "kinder": [
            { "typ": "ueberschrift", "ebene": 1, "text": "Was möchtest du reparieren?" },
            {
              "typ": "reihe",
              "kinder": [
                { "typ": "feld", "id": "start_link", "symbol": "fahrrad", "wert": "Fahrrad mit plattem Reifen", "entscheidung": "d25" },
                { "typ": "button", "id": "start_suche", "text": "Platz suchen", "betont": true, "entscheidung": "d10" }
              ]
            },
            { "typ": "meta", "id": "start_gratis", "text": "Die erste Beratung ist kostenlos.", "entscheidung": "d28" }
          ]
        }
      ]
    }
  ]
}
```

Eine Stufe der Zeitleiste:

```json
{
  "typ": "stufe",
  "id": "a_auftrag",
  "zeit": "+2 s",
  "kinder": [
    {
      "typ": "knoten", "id": "n_auftrag", "titel": "Auftrag", "symbol": "fahrrad", "entscheidung": "d27",
      "kinder": [{ "typ": "zeile", "text": "Hinweise ergänzen" }, { "typ": "zeile", "text": "Sprache wählen", "entscheidung": "d22" }]
    },
    { "typ": "beispiel", "symbol": "fahrrad", "text": "Fahrrad mit plattem Reifen" }
  ]
}
```
