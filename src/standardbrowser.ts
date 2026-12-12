// Öffnet die Seite im Standardbrowser des Systems, für Claude Code im Terminal (ADR 0001).
import { spawn } from 'node:child_process';

/** `url` stammt vom Studio selbst (http://127.0.0.1:<port>/), enthält also nichts, was cmd unter Windows deuten würde. */
export function imStandardbrowserOeffnen(url: string): void {
  const [befehl, ...args] =
    process.platform === 'darwin'
      ? ['open', url]
      : process.platform === 'win32'
        ? ['cmd', '/c', 'start', '""', url]
        : ['xdg-open', url];
  try {
    // stdio bleibt frei: über stdout spricht der Server MCP.
    const kind = spawn(befehl!, args, { stdio: 'ignore', detached: true, windowsHide: true, windowsVerbatimArguments: true });
    kind.on('error', () => {}); // Ohne Browser (etwa über SSH) bleibt die URL, die Claude in den Chat schreibt.
    kind.unref();
  } catch {
    // wie oben
  }
}
