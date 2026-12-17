// Rendert die Vereinssignatur mit Beispieldaten und der aktuellen docs/events.json
// nach docs/signature-preview.html (Vorschau ohne Outlook).
// Aufruf: node scripts/preview-signature.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSignatureHtml } from "../addin/src/signature-template.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const events = JSON.parse(readFileSync(join(root, "docs", "events.json"), "utf8"));

const person = {
  displayName: "Max Mustermann",
  jobTitle: "Vorstand",
  phone: "+49 34297 12345",
  mobilePhone: "",
  mail: "max.mustermann@kuhstall-grosspoesna.de",
};

const signature = buildSignatureHtml(person, { eventsHtml: events.html, eventCount: events.events?.length ?? events.count })
  // Vorschau liegt in docs/ → Logo relativ laden (funktioniert lokal und auf GitHub Pages)
  .replace(/https:\/\/[^"]*\/(addin\/assets\/kuhstall-logo\.png)/, "$1");

const page = `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><title>Signatur – Vorschau</title></head>
<body style="margin:2em;font-family:Arial,Helvetica,sans-serif;">
<p style="color:#888;font-size:12px;">Vorschau mit Beispieldaten · Termindaten vom ${events.generated} · ${events.count} Termin(e)</p>
<div style="border:1px solid #ddd;padding:16px;max-width:720px;">
<p>Hallo zusammen,</p><p>das ist eine Beispiel-E-Mail.</p><p>Viele Grüße</p>
${signature}
</div>
</body></html>
`;

const out = join(root, "docs", "signature-preview.html");
writeFileSync(out, page);
console.log(`Vorschau geschrieben: ${out} (${signature.length} Zeichen Signatur-HTML)`);
