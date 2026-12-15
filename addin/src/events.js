// Lädt events.json von GitHub Pages. Fehler/Zeitüberschreitung → null (dann kein Terminblock).

import { EVENTS_URL, EVENTS_TIMEOUT_MS } from "./config.js";
import { withTimeout } from "./util.js";

/** @returns {Promise<{html:string,count:number}|null>} */
export async function loadEvents() {
  try {
    // Zeitstempel gegen Zwischenspeicher (Pages-CDN cacht ca. 10 min, die Datei ändert sich täglich).
    const url = `${EVENTS_URL}?t=${Math.floor(Date.now() / 3600000)}`;
    const res = await withTimeout(fetch(url), EVENTS_TIMEOUT_MS, "events.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await withTimeout(res.json(), EVENTS_TIMEOUT_MS, "events.json");
    const count = Array.isArray(data.events) ? data.events.length : Number(data.count) || 0;
    return { html: typeof data.html === "string" ? data.html : "", count };
  } catch (e) {
    console.warn("Kuhstall-Signatur: events.json nicht geladen.", e && e.message);
    return null;
  }
}
