// Einstieg des Studio-Servers: ein Prozess je Claude-Session, spricht MCP über stdio (ADR 0001).
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { imStandardbrowserOeffnen } from './standardbrowser.js';
import { erstelleStudio } from './studio.js';

// Claude Code startet den Server im Projektordner und nennt ihn zusätzlich in CLAUDE_PROJECT_DIR.
const studio = erstelleStudio({
  repo: process.argv.includes('--project-required') ? undefined : process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  imBrowserOeffnen: imStandardbrowserOeffnen,
});

let beendet = false;
async function beenden() {
  if (beendet) return;
  beendet = true;
  await studio.schliessen();
  process.exit(0);
}

// Endet die Session, schließt Claude Code stdin; die Seite darf den Prozess dann nicht am Leben halten.
process.stdin.on('end', () => void beenden());
process.on('SIGTERM', () => void beenden());
process.on('SIGINT', () => void beenden());

await studio.mcp.connect(new StdioServerTransport());
