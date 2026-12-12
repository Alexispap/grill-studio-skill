# Grill Studio

**See what a product decision changes before you make it.** Grill Studio turns an interview into a live sketch. Try an answer, compare the result, then decide. If you change your mind later, the studio brings back the questions that depend on your choice.

For the interactive version, install the plugin in Claude Code. It includes the skill and the local preview server. For chat interviews only, see [Standalone skill](#standalone-skill). Ask questions in your preferred language. The studio controls are in German.

```text
/plugin install grill-studio --marketplace Alexispap/grill-studio-skill
```

![Im Reparaturcafé verändert die Antwort auf die Terminfrage den Knopf und den Steckbrief.](docs/vorschau.jpg)

## Ausprobieren

Können Gäste im Reparaturcafé direkt einen Termin buchen? Fahre über **Das Team bestätigt**. Schon vor dem Klick wird aus **Platz buchen** im Entwurf **Anfrage senden**. Wenn du später umentscheidest, siehst du, was du erneut prüfen solltest.

Du brauchst [Claude Code](https://code.claude.com/docs/en/setup) mit Anmeldung und [Node.js](https://nodejs.org/) ab Version 20. Nutze den Installationsbefehl oben in Claude Code. Er verwendet den [eigenen Plugin-Katalog dieses Projekts](https://code.claude.com/docs/en/plugins/install). Öffne danach das Projekt, in dem deine Planung liegen soll, und starte eine neue Sitzung.

```text
/grill-studio:grill-studio Gäste eines Reparaturcafés sollen ihren Termin selbst wählen.
```

Wenn deine Version den Installationsbefehl oben noch nicht kennt, nutze diese zwei Befehle in Claude Code.

```text
/plugin marketplace add Alexispap/grill-studio-skill
/plugin install grill-studio@alexispap-skills
```

Du kannst auch [das komplette Plugin herunterladen](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio.zip), entpacken und [für eine Sitzung starten](https://code.claude.com/docs/en/plugins/create). Gib im Terminal den Pfad zum entpackten Ordner an. Die Ordner `.claude-plugin`, `dist` und `seite` gehören zusammen.

```sh
claude --plugin-dir "/Pfad/zu/grill-studio"
```

## Standalone skill

For agents that support [Agent Skills](https://agentskills.io/), install the interview instructions with the [skills CLI](https://github.com/vercel-labs/skills) or extract the [standalone skill](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio-Skill.zip) into your agent's skills directory.

```sh
npx skills add Alexispap/grill-studio-skill --skill grill-studio
```

Ask your agent to use Grill Studio to plan a product. In chat mode it explains how each answer would change your design. The browser, saved rounds and file exports require the full plugin above. Choose one installation method per client.

## Im Studio arbeiten

- **Vorschau** zeigt dir beim Überfahren einer Antwort, was sich ändern würde. Ein Klick bestätigt die Wahl. Du kannst auch selbst antworten oder die Frage verschieben.
- **Gestaltung** lässt dich Farben, Schriften und Abstände vergleichen. Wechsle zwischen Handy und Desktop, um denselben Entwurf in beiden Größen zu sehen.
- **Gliederung** öffnet frühere Entscheidungen erneut. Abhängige Fragen sind mit „Zu prüfen“ markiert.
- **Passt so** speichert den fertigen Entwurf. Eine funktionsfähige App entsteht erst in einem eigenen Arbeitsschritt.

## Speichern und weitergeben

Die Vorschau läuft auf deinem Rechner. Der verwendete KI-Dienst erhält die Inhalte der Fragerunden und beim Fortsetzen den gespeicherten Stand. Wähle eine passende Umgebung für vertrauliche Vorhaben. Besprochene Begriffe und Entscheidungen können zusätzlich in Projektdateien wie `GLOSSARY.md`, `CONTEXT.md` und `docs/adr/` stehen.

Unter `docs/blueprints/<vorhaben>/` liegen diese Dateien.

| Datei | Inhalt |
| --- | --- |
| `blueprint.json` | Privater Arbeitsstand mit allen Runden und Antworten. Behalte ihn zum Fortsetzen im selben Projekt. Schließe ihn bei Bedarf von der Versionsverwaltung aus. |
| `blueprint.html` | Eigenständige Ansicht mit dem letzten Entwurf. Ab 0.8.2 enthält sie keinen eingebetteten Rundenverlauf und keine separaten Rohantworten. |
| `steckbrief.md` | Zusammenfassung mit Entscheidungen, Gestaltung und offenen Fragen. |

**Prüfe die sichtbaren Inhalte vor der Weitergabe.** Die Ausgangsidee und in den Entwurf übernommene Angaben bleiben enthalten. Frühere HTML-Dateien ändern sich durch ein Update nicht. Öffne das Vorhaben mit der neuen Version, bitte um einen neuen Export und bestätige mit **Passt so**.

Bei einem Neuladen im selben Tab bleiben bestätigte Antworten erhalten, sofern der Browser Sitzungsspeicher erlaubt. Schließe die Runde ab, bevor du den Tab oder die Sitzung beendest. Zum Fortsetzen nenne im selben Projekt den bisherigen Namen.

## Herkunft und Lizenz

Grill Studio von [Alexis Papathanassopoulos](https://github.com/Alexispap) steht unter der [MIT-Lizenz](LICENSE). Die Fragemethode und die Arbeit mit Projektbegriffen basieren auf [grilling und domain-modeling von Matt Pocock](https://github.com/mattpocock/skills/tree/d53cabc38325c1c0ac60ab59d357f51783200cf6). Seine [MIT-Lizenz](skills/grill-studio/references/LICENSE-mattpocock-skills.txt) liegt den Originaltexten bei. [Alle Quellen und Lizenzhinweise](THIRD_PARTY.md).

## Entwicklung

Für die lokale Prüfung brauchst du Node.js 24 und Google Chrome. Die Tests bauen beide ausgelieferten Programme neu und verwenden fiktive Projekte ohne KI-Konto.

```sh
npm ci
npm run typecheck
npm test
```

Die Browser- und Serverprüfungen decken den lokalen Ablauf ab. Das Verhalten in einer angemeldeten KI-Sitzung hängt vom jeweiligen Programm und Modell ab.
