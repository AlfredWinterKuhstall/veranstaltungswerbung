// Liest die kommenden Veranstaltungen von der Wix-Webseite des Vereins und erzeugt
//   docs/events.json        – die nächsten Termine als Daten (für das Outlook-Add-in)
//   docs/events-block.html  – den fertigen HTML-Terminblock (für die Exchange-Regel und zur Vorschau)
//   docs/events-block.txt   – dieselbe Liste als reiner Text
//
// Aufruf: node scripts/fetch-events.mjs [--max 5] [--source <url|datei>]
// Keine Abhängigkeiten; benötigt Node 18+ (fetch).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://www.kuhstall-grosspoesna.de";
const LIST_PAGE = `${SITE}/veranstaltungen`;
const TZ = "Europe/Berlin";
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "docs");

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const MAX = Number(arg("max", "5"));
const SOURCE = arg("source", LIST_PAGE);

async function loadHtml(source) {
  if (!/^https?:/.test(source)) return readFile(source, "utf8");
  const res = await fetch(source, { headers: { "User-Agent": "Mozilla/5.0 (Veranstaltungs-Signatur)" } });
  if (!res.ok) throw new Error(`Webseite antwortet mit HTTP ${res.status}`);
  return res.text();
}

// Wix legt die Daten der Seitenmodule als JSON in <script type="application/json">-Blöcken ab.
// Wir durchsuchen alle davon nach Objekten, die wie eine Wix-Events-Veranstaltung aussehen.
function extractEvents(html) {
  const found = new Map();
  const scriptRe = /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g;
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    const cfg = node.scheduling?.config;
    if (node.id && node.title && node.slug && cfg?.startDate) {
      found.set(node.id, node);
      return;
    }
    Object.values(node).forEach(visit);
  };
  for (const [, body] of html.matchAll(scriptRe)) {
    if (!body.includes("scheduling")) continue;
    try {
      visit(JSON.parse(body));
    } catch {
      /* kein gültiges JSON – überspringen */
    }
  }
  return [...found.values()];
}

function toEvent(raw) {
  const cfg = raw.scheduling.config;
  const loc = raw.location ?? {};
  const city = loc.fullAddress?.city;
  return {
    id: raw.id,
    title: raw.title.trim(),
    start: cfg.startDate,
    end: cfg.endDateHidden ? null : cfg.endDate ?? null,
    scheduleTbd: Boolean(cfg.scheduleTbd),
    location: [loc.name, city && !String(loc.name ?? "").includes(city) ? city : null].filter(Boolean).join(", "),
    url: `${SITE}/events/${raw.slug}`,
  };
}

// Kommend = Beginn ab heute 00:00 Uhr (deutsche Zeit); Termine des laufenden Tages bleiben also stehen.
function startOfTodayBerlin(now = new Date()) {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  // Mitternacht Berlin liegt je nach Sommer-/Winterzeit 1–2 Stunden vor Mitternacht UTC.
  const utcMidnight = new Date(`${ymd}T00:00:00Z`);
  const offsetMin = (new Date(utcMidnight.toLocaleString("en-US", { timeZone: TZ })) - new Date(utcMidnight.toLocaleString("en-US", { timeZone: "UTC" }))) / 60000;
  return new Date(utcMidnight.getTime() - offsetMin * 60000);
}

const fmtDate = new Intl.DateTimeFormat("de-DE", { timeZone: TZ, weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
const fmtTime = new Intl.DateTimeFormat("de-DE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function lineParts(ev) {
  const d = new Date(ev.start);
  return { date: `${fmtDate.format(d)}, ${fmtTime.format(d)} Uhr`, title: ev.title, location: ev.location };
}

function renderHtml(events) {
  if (events.length === 0) return "";
  const rows = events
    .map((ev) => {
      const p = lineParts(ev);
      return `<tr><td style="padding:1px 12px 1px 0;white-space:nowrap;vertical-align:top;">${esc(p.date)}</td>` +
        `<td style="padding:1px 0;vertical-align:top;"><a href="${esc(ev.url)}" style="color:#2e6b30;text-decoration:none;font-weight:bold;">${esc(p.title)}</a>` +
        (p.location ? ` &middot; ${esc(p.location)}` : "") + `</td></tr>`;
    })
    .join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#333;margin-top:12px;">` +
    `<div style="font-weight:bold;margin-bottom:4px;">Unsere nächsten Veranstaltungen</div>` +
    `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12px;color:#333;">${rows}</table>` +
    `<div style="margin-top:4px;"><a href="${LIST_PAGE}" style="color:#2e6b30;">Alle Veranstaltungen</a></div></div>`;
}

function renderText(events) {
  if (events.length === 0) return "";
  const lines = events.map((ev) => {
    const p = lineParts(ev);
    return `${p.date} · ${p.title}${p.location ? ` · ${p.location}` : ""}`;
  });
  return ["Unsere nächsten Veranstaltungen", ...lines, `Alle Veranstaltungen: ${LIST_PAGE}`].join("\n");
}

async function main() {
  const html = await loadHtml(SOURCE);
  const all = extractEvents(html).map(toEvent);
  if (all.length === 0) throw new Error("Keine Veranstaltungsdaten auf der Seite gefunden – hat sich der Seitenaufbau geändert?");

  const from = startOfTodayBerlin();
  const upcoming = all
    .filter((ev) => !ev.scheduleTbd && new Date(ev.start) >= from)
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .slice(0, MAX);

  const out = {
    generated: new Date().toISOString(),
    source: LIST_PAGE,
    count: upcoming.length,
    events: upcoming,
    html: renderHtml(upcoming),
    text: renderText(upcoming),
  };

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(join(OUT_DIR, "events.json"), JSON.stringify(out, null, 2) + "\n");
  await writeFile(join(OUT_DIR, "events-block.html"), `<!DOCTYPE html><meta charset="utf-8"><title>Terminblock – Vorschau</title>\n${out.html}\n`);
  await writeFile(join(OUT_DIR, "events-block.txt"), out.text + "\n");

  console.log(`${all.length} Veranstaltung(en) gefunden, davon ${upcoming.length} kommend:`);
  console.log(out.text || "(keine kommenden Termine – Block bleibt leer)");
}

main().catch((err) => {
  console.error(`Fehler: ${err.message}`);
  process.exit(1);
});
