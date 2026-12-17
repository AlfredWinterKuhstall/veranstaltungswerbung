// Vereinssignatur – HTML-Vorlage (Aufbau nach der bisherigen Vereinssignatur, Stand 12/2026).
// Reine Funktionen ohne DOM/Office-Abhängigkeit: läuft im Add-in (auch in der JS-only-Runtime
// des klassischen Outlook), in Node (Vorschau, Tests).
//
// Zum Ändern von Texten/Aussehen: nur TEXT und STYLE unten anpassen.
// Personenbezogene Teile (Name, Funktion, Telefon, E-Mail) kommen aus Microsoft 365.

import { BASE_URL } from "./config.js";

export const TEXT = {
  greeting: "Mit freundlichen Grüßen",
  logoUrl: `${BASE_URL}addin/assets/kuhstall-logo.png`,
  logoAlt: "Soziokulturelles Zentrum KuHstall e.V. – Kunst und Handwerk",
  logoLink: "https://www.kuhstall-grosspoesna.de",
  funding: "Gefördert durch den Kulturraum Leipziger Raum und durch das Kommunale Jobcenter",
  slogan: "„KULTUR FÜR ALLE UND KULTUR VON ALLEN“",
  address: ["Hauptstraße 19", "04463 Großpösna"],
  legal: ["Vereinsvorsitzender: Henry Hüttel", "Vereinsregisternummer: AG Borna VR 620"],
  phoneLabel: "Tel:",
  mobileLabel: "Mobil:",
  mailLabel: "Mail:",
};

const LINK_BLUE = "#0563c1";
export const STYLE = {
  wrapper: "font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.35;color:#000;",
  block: "margin:0 0 14px 0;",
  // Gruß in der Standardschrift von Outlook (Aptos 12 pt), damit er wie der Mailtext aussieht
  greeting: "font-family:Aptos,Calibri,Arial,Helvetica,sans-serif;font-size:12pt;line-height:1.3;margin:0 0 14px 0;",
  logo: "display:block;border:0;width:320px;max-width:100%;height:auto;",
  funding: "font-size:8px;line-height:1.2;color:#555;margin:2px 0 0 0;width:170px;",
  slogan: "font-size:16px;margin:0;",
  bold: "font-weight:bold;",
  link: `color:${LINK_BLUE};text-decoration:underline;`,
  rule: "border:0;border-top:1px solid #2e6b30;margin:4px 0 0 0;width:320px;height:0;",
};
const LOGO_WIDTH = 320;
const LOGO_HEIGHT = 106; // 800×266 Pixel → 320×106

/** Escaped Text für die Verwendung in HTML-Inhalt und Attributen. */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const clean = (v) => (typeof v === "string" ? v.trim() : "");

/** Telefonnummer für tel:-Links (nur Ziffern und führendes +). */
function telHref(phone) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

const lines = (arr) => arr.map(escapeHtml).join("<br>");

/**
 * Baut die Signatur als HTML.
 * @param {object} person  { displayName, jobTitle, phone, mobilePhone, mail } – leere Felder entfallen
 * @param {object} [options]
 * @param {string} [options.eventsHtml]  fertiger Terminblock (aus events.json, vertrauenswürdig)
 * @param {number} [options.eventCount]  Anzahl Termine; 0 → kein Terminblock
 */
export function buildSignatureHtml(person = {}, options = {}) {
  const name = clean(person.displayName);
  const jobTitle = clean(person.jobTitle);
  const phone = clean(person.phone);
  const mobile = clean(person.mobilePhone);
  const mail = clean(person.mail);

  const parts = [];

  // Gruß und Name
  parts.push(`<div style="${STYLE.greeting}">${escapeHtml(TEXT.greeting)}${name ? `<br>${escapeHtml(name)}` : ""}</div>`);

  // Logo (KuHstall + Kunst und Handwerk) mit Förderhinweis
  parts.push(
    `<div style="${STYLE.block}">` +
      `<a href="${escapeHtml(TEXT.logoLink)}"><img src="${escapeHtml(TEXT.logoUrl)}" alt="${escapeHtml(TEXT.logoAlt)}" ` +
      `width="${LOGO_WIDTH}" height="${LOGO_HEIGHT}" style="${STYLE.logo}"></a>` +
      `<div style="${STYLE.funding}">${escapeHtml(TEXT.funding)}</div>` +
      `</div>`
  );

  // Leitspruch und Anschrift
  parts.push(`<div style="${STYLE.block}"><div style="${STYLE.slogan}">${escapeHtml(TEXT.slogan)}</div>${lines(TEXT.address)}</div>`);

  // Vereinsangaben, dann Person
  const person_ = [lines(TEXT.legal)];
  if (name) person_.push(`<span style="${STYLE.bold}">${escapeHtml(name)}</span>`);
  if (jobTitle) person_.push(`<span style="${STYLE.bold}">${escapeHtml(jobTitle)}</span>`);
  const phoneLine = (label, number) => {
    const href = telHref(number);
    const shown = escapeHtml(number);
    return `${escapeHtml(label)} ${href ? `<a href="${escapeHtml(href)}" style="color:#000;text-decoration:none;">${shown}</a>` : shown}`;
  };
  if (phone) person_.push(phoneLine(TEXT.phoneLabel, phone));
  if (mobile && mobile !== phone) person_.push(phoneLine(TEXT.mobileLabel, mobile));
  if (mail) {
    person_.push(`${escapeHtml(TEXT.mailLabel)} <a href="mailto:${escapeHtml(mail)}" style="${STYLE.link}">${escapeHtml(mail)}</a>`);
  }
  parts.push(`<div style="${STYLE.block}">${person_.join("<br>")}</div>`);

  // Terminliste
  const eventsHtml = typeof options.eventsHtml === "string" ? options.eventsHtml.trim() : "";
  if (eventsHtml !== "" && options.eventCount !== 0) {
    parts.push(`<hr style="${STYLE.rule}">`);
    parts.push(eventsHtml);
  }

  return `<div style="${STYLE.wrapper}">${parts.join("")}</div>`;
}
