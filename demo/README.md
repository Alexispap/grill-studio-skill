# Interactive sample

Open [the standalone HTML file](../pages/index.html) in a browser. It works offline. Three bilingual examples use fixed sample data. The first choice can unlock a fourth question. Reloading starts a fresh interview. The demo uses the same sketch renderer as the plugin.

## Rebuild and verify

Use Node.js 24 and a local Chrome installation. From the repository root run

```sh
npm ci
npm run build
node demo/check.mjs
```

The check runs offline at five widths. It verifies previews, language switching, conflicting choices, undo and redo, focus, simulated failure and recovery, editing earlier choices and restarting.

## GitHub Pages

The [live demo](https://alexispap.github.io/grill-studio-skill/) uses the standalone HTML from the `pages` directory. The dedicated `gh-pages` branch contains only the generated page. Keep project files and test exports private.
