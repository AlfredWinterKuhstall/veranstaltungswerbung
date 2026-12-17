// Baut das Add-in nach docs/addin/ (wird von GitHub Pages ausgeliefert).
//   launchevent.js            – HTML-Runtime (Outlook im Web, neues Outlook, mobil), geladen von commands.html
//   launchevent-jsruntime.js  – JS-only-Runtime des klassischen Outlook für Windows (Override im Manifest)
// Aufruf: npm run build:addin

import { build } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "addin", "src");
const out = join(root, "docs", "addin");
mkdirSync(out, { recursive: true });

const common = {
  entryPoints: [join(src, "launchevent.js")],
  bundle: true,
  format: "iife",
  platform: "browser",
  minify: true,
  legalComments: "none",
  logLevel: "info",
};

// HTML-Runtime (Edge WebView2 / Browser / mobile WebViews)
await build({ ...common, target: ["es2020"], outfile: join(out, "launchevent.js") });
// JS-only-Runtime (klassisches Outlook): kein DOM; konservativeres Sprachniveau
await build({ ...common, target: ["es2017"], outfile: join(out, "launchevent-jsruntime.js") });

for (const f of ["commands.html", "info.html"]) copyFileSync(join(src, f), join(out, f));
mkdirSync(join(out, "assets"), { recursive: true });
copyFileSync(join(root, "addin", "assets", "kuhstall-logo.png"), join(out, "assets", "kuhstall-logo.png"));
execFileSync(process.execPath, [join(root, "addin", "tools", "make-icons.mjs"), join(out, "assets")], { stdio: "inherit" });
console.log("Add-in gebaut → docs/addin/");
