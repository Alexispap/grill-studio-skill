# Grill Studio 2.0

![Grill Studio – Preview each choice in a live sketch. A selected answer points to the button it changes in a bicycle repair booking app.](docs/grill-studio-github.jpg)

[Try the interactive demo](https://alexispap.github.io/grill-studio-skill/) · [Watch the 20-second walkthrough](docs/grill-studio.mp4)

**See what a product decision changes before you make it.** Grill Studio turns an interview into a live sketch. Preview an answer, compare the result, then decide. If you change your mind later, the studio brings back the questions that depend on your choice.

Grill Studio builds on Matt Pocock’s [grilling](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/productivity/grilling) and [domain-modeling](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/engineering/domain-modeling) skills. It adds a live preview so you can see how each answer affects the design.

Open `pages/index.html` in your browser to explore three offline examples. Try requiring approval at the Repair Café, compare contrasting workout designs or see why open links and editor access conflict in a team. No account or installation is required. The full plugin includes the skill and the local preview server. For chat interviews only, see [Standalone skill](#standalone-skill). Ask questions in your preferred language. Switch between English and German in the toolbar. This changes the controls and leaves your content intact.

```text
/plugin install grill-studio --marketplace Alexispap/grill-studio-skill
```

![A repair café booking form, two possible answers and a live preview of the team approval option.](docs/vorschau.jpg)

## Try it

Imagine a repair café. Can guests book a time slot immediately, or does the team need to approve each request? In the example above, previewing **The team approves** changes the button from **Book my spot** to **Send request**. You can see the effect before you click.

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

## Codex

Download the [full release](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio.zip) and keep the extracted folder in a stable location. From the extracted `grill-studio` directory, register the local server with the Codex CLI.

```sh
codex mcp add grill-studio -- node "$PWD/dist/studio-server.js"
```

Install the skill below as well. If you already have Grill Studio, update your existing server and skill together and avoid duplicate registrations. Start a fresh Codex session in your project and ask it to use `$grill-studio` with your idea.

## Standalone skill

For agents that support [Agent Skills](https://agentskills.io/), install the interview instructions with the [skills CLI](https://github.com/vercel-labs/skills) or extract the [standalone skill](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio-Skill.zip) into your agent's skills directory.

```sh
npx skills add Alexispap/grill-studio-skill --skill grill-studio
```

Ask your agent to use Grill Studio to plan a product. In chat mode it explains how each answer would change your design. The interactive interview and file exports require the local server in the full release. Choose one installation method per client.

## Working in the studio

- **Move through a flow.** Select the screen name to jump to any step, or use the arrows beside it. The preview follows the current question. On smaller screens, **Questions** opens the decision list.
- **Compare outcomes.** Hover over an answer or focus it to see the change. Choose **Side by side** for a direct comparison. Select an answer and confirm with **Use this answer**. You can also write your own answer.
- **Pick a visual direction.** One choice combines color, theme, type, shape, surface treatment, spacing and tone. Keep the direction and request changes in your own words.
- **Try the flow.** Use the controls inside the simulation to rehearse successful actions and exceptions. No messages or bookings are sent.
- **Revisit a decision.** Undo and redo apply to the current round. Reopening an earlier decision flags dependent choices for review.
- **Finish the plan.** Review the requirements, data model and acceptance checks in **Build plan** when available. Confirm the final draft to save the HTML and Markdown files. Building the app is a separate step.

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

Grill Studio by [Alexis Papathanassopoulos](https://github.com/Alexispap) is available under the [MIT license](LICENSE). The interview method and the approach to project terminology are based on [Matt Pocock's grilling and domain-modeling skills](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb). The original reference texts include [his MIT license](skills/grill-studio/references/LICENSE-mattpocock-skills.txt). See [third-party credits and licenses](THIRD_PARTY.md) for all bundled components.

## Development

Use Node.js 24 and Google Chrome to run the full suite. The tests rebuild the server and offline viewer and use fictional projects without an AI account.

```sh
npm ci
npm run typecheck
npm test
```

The browser and server tests cover the local workflow. Behavior in a signed-in AI session depends on the client and model.
