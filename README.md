# Grill Studio

![Grill Studio – Preview each choice in a live sketch. A selected answer points to the button it changes in a bicycle repair booking app.](docs/grill-studio-github.jpg)

**See what a product decision changes before you make it.** Grill Studio turns an interview into a live sketch. Preview an answer, compare the result, then decide. If you change your mind later, the studio brings back the questions that depend on your choice.

For the interactive version, install the plugin in Claude Code. It includes the skill and the local preview server. For chat interviews only, see [Standalone skill](#standalone-skill). Ask questions in your preferred language. The studio controls are in German.

```text
/plugin install grill-studio --marketplace Alexispap/grill-studio-skill
```

![A repair café booking form, two possible answers and a live preview of the team approval option.](docs/vorschau.jpg)

## Try it

Imagine a repair café. Can guests book a time slot immediately, or does the team need to approve each request? In the example above, hovering over **Das Team bestätigt** (the team confirms) changes the button from **Platz buchen** (book a slot) to **Anfrage senden** (send a request). You can see the effect before you click.

You need [Claude Code](https://code.claude.com/docs/en/setup) with a signed-in account and [Node.js](https://nodejs.org/) 20 or later. Run the install command above in Claude Code. It uses [this repository as a plugin marketplace](https://code.claude.com/docs/en/plugins/install). Start a new session in the project where you want to save the plan, then try this prompt.

```text
/grill-studio:grill-studio Help me plan a booking app for a repair café. Guests should be able to choose a time slot.
```

If your version of Claude Code doesn't support the one-step install, run these two commands instead.

```text
/plugin marketplace add Alexispap/grill-studio-skill
/plugin install grill-studio@alexispap-skills
```

To try the plugin [for one session](https://code.claude.com/docs/en/plugins/create), [download the complete plugin](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio.zip), unzip it and run the following command in your terminal. Replace the example path with the folder containing `.claude-plugin`, `dist` and `seite`. The plugin comes prebuilt.

```sh
claude --plugin-dir "/path/to/grill-studio"
```

## Standalone skill

For agents that support [Agent Skills](https://agentskills.io/), install the interview instructions with the [skills CLI](https://github.com/vercel-labs/skills) or extract the [standalone skill](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio-Skill.zip) into your agent's skills directory.

```sh
npx skills add Alexispap/grill-studio-skill --skill grill-studio
```

Ask your agent to use Grill Studio to plan a product. In chat mode it explains how each answer would change your design. The browser, saved rounds and file exports require the full plugin above. Choose one installation method per client.

## Working in the studio

- **Preview a choice.** Hover over an answer to see the proposed change. Click to choose it, write your own answer or select **Später** to come back to it.
- **Explore the design.** Open **Gestaltung** to compare colors, type and spacing. Switch between phone and desktop views of the same draft.
- **Revisit a decision.** Select an earlier decision in the outline. Any choices that depend on it are marked **Zu prüfen** for review.
- **Finish the plan.** Select **Passt so** to save the final design. Building the app is a separate step.

## Saving and sharing

The preview runs on your computer. Your AI provider receives the interview answers and, when you resume, the saved project history. Use an environment appropriate for the material. Agreed terms and decisions may also appear in project files such as `GLOSSARY.md`, `CONTEXT.md` and `docs/adr/`.

Grill Studio saves these files in `docs/blueprints/<project-name>/` within your project.

| File | Contents |
| --- | --- |
| `blueprint.json` | Private working file with all rounds and answers. Keep it to resume the project. Exclude it from version control if needed. |
| `blueprint.html` | A self-contained, offline view of the final sketch. As of 0.8.2, it omits the interview history and separate raw answer records. |
| `steckbrief.md` | A summary of decisions, scope, design and open questions. |

**Review the visible content before sharing.** The original project brief and any details incorporated into the design remain visible. Updating the plugin does not change older HTML files. To replace one, reopen the project with the new version, request a fresh export and confirm with **Passt so**.

Confirmed answers survive a reload in the same tab if the browser allows session storage. Finish the round before closing the tab or ending the session. To resume, use the same project name in the same folder.

## Credits and license

Grill Studio by [Alexis Papathanassopoulos](https://github.com/Alexispap) is available under the [MIT license](LICENSE). The interview method and the approach to project terminology are based on [Matt Pocock's grilling and domain-modeling skills](https://github.com/mattpocock/skills/tree/d53cabc38325c1c0ac60ab59d357f51783200cf6). The original reference texts include [his MIT license](skills/grill-studio/references/LICENSE-mattpocock-skills.txt). See [third-party credits and licenses](THIRD_PARTY.md) for all bundled components.

## Development

Use Node.js 24 and Google Chrome to run the full suite. The tests rebuild the server and offline viewer and use fictional projects without an AI account.

```sh
npm ci
npm run typecheck
npm test
```

The browser and server tests cover the local workflow. Behavior in a signed-in AI session depends on the client and model.
