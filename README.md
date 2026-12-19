# Grill Studio 2.2.0

![Grill Studio – Preview each choice in a live sketch. A selected answer points to the button it changes in a bicycle repair booking app.](docs/grill-studio-github.jpg)

[Install for Codex](https://alexispap.github.io/grill-studio-skill/install/) · [Install for Claude Code](https://alexispap.github.io/grill-studio-skill/install/#claude) · [Try the interactive demo](https://alexispap.github.io/grill-studio-skill/) · [Watch the earlier 2.0 walkthrough](docs/grill-studio.mp4)

**See what a product decision changes before you make it.** Grill Studio turns an interview into a live sketch. Preview an answer, compare the result, then decide. If you change your mind later, the studio brings back the questions that depend on your choice.

Grill Studio builds on Matt Pocock’s [grilling](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/productivity/grilling) and [domain-modeling](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/engineering/domain-modeling) skills. It adds a live preview so you can see how each answer affects the design.

Open `pages/index.html` in your browser to explore three offline examples. Try requiring approval at the Repair Café, compare contrasting workout designs or see why open links and editor access conflict in a team. No account or installation is required. The full plugin includes the skill and the local preview server. For chat interviews only, see [Standalone skill](#standalone-skill). Ask questions in your preferred language. Switch between English and German in the toolbar. This changes the controls and leaves your content intact.

![A repair café booking form, two possible answers and a live preview of the team approval option.](docs/vorschau.jpg)

**Folio** keeps the project outline, current question and live preview together on desktop. Open **Compare A/B** to try **Duett**. Each alternative shows how the same decision would affect your project. On small screens the alternatives stack vertically.

![Duett shows the booking and request buttons alongside their consequences.](docs/duett.jpg)

## Before installing

Grill Studio is a private, non-commercial project maintained by Alexis Papathanassopoulos without revenue. This describes the maintainer’s activity. The MIT license permits commercial use by others. The project is independent of Matt Pocock, Anthropic and OpenAI.

Read the [publisher and usage notes](https://alexispap.github.io/grill-studio-skill/install/terms/), [privacy notice](https://alexispap.github.io/grill-studio-skill/install/privacy/) and [private security reporting instructions](SECURITY.md). [Verify the release and checksums](docs/releases.md) before installation. Use a trusted project, keep a separate backup and check AI-generated plans before relying on them.

## Install

Choose one route per app. The full studio requires Node.js 20+ and a client that supports local MCP servers. The server comes prebuilt. Start a new session in your project after installing. If you previously added the server manually, avoid running a second copy.

### Codex

Run in a terminal with the Codex CLI. Skip the first line if the marketplace is already configured.

```sh
codex plugin marketplace add Alexispap/grill-studio-skill &&
codex plugin add grill-studio@alexispap-skills
```

Try `$grill-studio Plan a booking app for a repair café.`

### Claude Code with the short command

On macOS or Linux with Git and the default Claude directory, install the full studio as a [personal skill with a plugin](https://code.claude.com/docs/en/plugins/create). The destination must be new or empty. If your administrator blocks skills-directory plugins, use the marketplace instead.

```sh
git clone --depth 1 --branch claude-short https://github.com/Alexispap/grill-studio-skill.git ~/.claude/skills/grill-studio
```

Try `/grill-studio Plan a booking app for a repair café.` The [short-command ZIP](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio-Short.zip) has the same layout. Extract it under your Claude skills directory.

### Claude Code marketplace

Run each line separately in Claude Code. Some Claude Code versions run npm ci automatically for the repository lockfile. The short installation avoids that download. Marketplace skills include the plugin name to prevent collisions.

```text
/plugin marketplace add Alexispap/grill-studio-skill
/plugin install grill-studio@alexispap-skills
```

Try `/grill-studio:grill-studio Plan a booking app for a repair café.`

### Grill Studio Lite

For a chat-only interview with a copyable Markdown brief, choose `grill-studio-lite@alexispap-skills` in the same marketplace instead. Use `$grill-studio-lite` in Codex or `/grill-studio-lite:grill-studio-lite` in Claude Code. Lite has no server, file access or browser preview. [Download Lite](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio-Lite.zip).

### Updates

- For [Claude marketplace updates](https://code.claude.com/docs/en/plugins/install), open `/plugin`, choose Marketplaces → alexispap-skills and turn on auto-update. Run `/reload-plugins` or restart.
- For the Git-based short command, run `git -C ~/.claude/skills/grill-studio pull --ff-only`. For ZIP installs, replace the extracted version with the new release after preserving local edits.
- For Codex, run `codex plugin marketplace upgrade alexispap-skills && codex plugin add grill-studio@alexispap-skills`. Substitute the Lite name if needed.
- Optional weekly updates on macOS and Linux are available through [the update script](scripts/update.sh). Schedule `sh /absolute/path/to/scripts/update.sh codex` with your own scheduler using your normal CLI environment. Choose `lite` or `short` for those installations. Only schedule this if you trust future releases. Nothing is scheduled by default.

[Privacy](https://alexispap.github.io/grill-studio-skill/install/privacy/) · [License](LICENSE) · [Support](https://github.com/Alexispap/grill-studio-skill/issues)

## Standalone skill

For agents that support [Agent Skills](https://agentskills.io/), install the interview instructions with the [skills CLI](https://github.com/vercel-labs/skills) or extract the [standalone skill](https://github.com/Alexispap/grill-studio-skill/releases/latest/download/Grill-Studio-Skill.zip) into your agent's skills directory.

```sh
npx skills add Alexispap/grill-studio-skill --skill grill-studio
```

Ask your agent to use Grill Studio to plan a product. In chat mode it explains how each answer would change your design. The interactive interview and file exports require the local server in the full release. Choose one installation method per client.

## Working in the studio

- **Move through a flow.** Select the screen name to jump to any step, or use the arrows beside it. The preview follows the current question. On smaller screens, **Questions** opens the decision list.
- **Compare outcomes.** With **Preview** on, select an answer to see the change. Choose **Compare A/B** to see the alternatives together. Select an answer and confirm with **Use this answer**. You can also write your own answer.
- **Pick a visual direction.** One choice combines color, theme, type, shape, surface treatment, spacing and tone. Keep the direction and request changes in your own words.
- **Try the flow.** Use the controls inside the simulation to rehearse successful actions and exceptions. No messages or bookings are sent.
- **Revisit a decision.** Undo and redo apply to the current round. Reopening an earlier decision flags dependent choices for review.
- **Finish the plan.** Review the requirements, data model and acceptance checks in **Build plan** when available. Confirm the final draft to save the HTML and Markdown files. Building the app is a separate step.

## Saving and sharing

The preview runs on your computer. Your AI provider receives the interview answers and, when you resume, the saved project history. Use an environment appropriate for the material. Agreed terms and decisions may also appear in project files such as `GLOSSARY.md`, `CONTEXT.md` and `docs/adr/`.

Check the local path on the question card before submitting. If it is wrong, stop and reopen the correct project. Each submitted round saves the working state. The final confirmation writes the exports. Before replacing existing HTML or Markdown, Grill Studio copies the previous files to a new timestamped folder under `backups/` alongside the exports. A failed backup stops the export. To restore a version, close the session, keep the current files and copy the saved pair back. Backups can contain private information and accumulate until you remove them. They do not restore the JSON interview history. Avoid simultaneous editing and exclude private work and backups from Git and cloud sync.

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
