// Trägt GitHub-Konto und Client-ID der Entra-App in Add-in-Konfiguration und Manifest ein.
// Mehrfach ausführbar (ersetzt auch zuvor eingetragene Werte).
//
// Aufruf: node scripts/configure.mjs --github-user <konto> --client-id <GUID>
//   (einzelne Angaben dürfen fehlen; dann bleibt der bisherige Wert)
// Danach: npm run build:addin

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = join(root, "addin", "src", "config.js");
const MANIFEST = join(root, "addin", "manifest.xml");

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const user = arg("github-user")?.trim().toLowerCase();
const clientId = arg("client-id")?.trim().toLowerCase();

if (!user && !clientId) {
  console.error("Aufruf: node scripts/configure.mjs --github-user <konto> --client-id <GUID>");
  process.exit(1);
}
if (user && !/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(user)) {
  console.error(`Ungültiger GitHub-Kontoname: ${user}`);
  process.exit(1);
}
if (clientId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(clientId)) {
  console.error(`Client-ID muss eine GUID sein: ${clientId}`);
  process.exit(1);
}

function replaceAll(text, re, value, what) {
  if (!re.test(text)) throw new Error(`Stelle nicht gefunden: ${what}`);
  return text.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"), value);
}

// 1) addin/src/config.js
let config = readFileSync(CONFIG, "utf8");
if (user) config = replaceAll(config, /export const GITHUB_USER = "[^"]*";/, `export const GITHUB_USER = "${user}";`, "GITHUB_USER in config.js");
if (clientId) config = replaceAll(config, /export const ADDIN_CLIENT_ID = "[^"]*";/, `export const ADDIN_CLIENT_ID = "${clientId}";`, "ADDIN_CLIENT_ID in config.js");
writeFileSync(CONFIG, config);

// 2) addin/manifest.xml
let manifest = readFileSync(MANIFEST, "utf8");
if (user) manifest = replaceAll(manifest, /https:\/\/[A-Za-z0-9_-]+\.github\.io/, `https://${user}.github.io`, "GitHub-Pages-URLs im Manifest");
const cur = /<Resource>api:\/\/([A-Za-z0-9_-]+)\.github\.io\/([^<]+)<\/Resource>/.exec(manifest);
if (!cur) throw new Error("Stelle nicht gefunden: WebApplicationInfo/Resource");
const newUser = user || cur[1];
const newId = clientId || cur[2];
manifest = manifest.replace(cur[0], `<Resource>api://${newUser}.github.io/${newId}</Resource>`);
manifest = replaceAll(manifest, /(<WebApplicationInfo>\s*<Id>)[^<]*(<\/Id>)/, `$1${newId}$2`, "WebApplicationInfo/Id");
writeFileSync(MANIFEST, manifest);

console.log(`Konfiguriert: GitHub-Konto = ${newUser}, Client-ID = ${newId}`);
console.log(`Basis-URL: https://${newUser}.github.io/veranstaltungswerbung/`);
console.log("Weiter mit: npm run build:addin");
