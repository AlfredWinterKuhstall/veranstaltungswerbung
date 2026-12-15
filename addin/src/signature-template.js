// Vereinssignatur – HTML-Vorlage.
// Reine Funktionen ohne DOM/Office-Abhängigkeit: läuft im Add-in (auch in der JS-only-Runtime
// des klassischen Outlook), in Node (Vorschau, Tests).
//
// Zum Ändern des Aussehens: nur STYLE und TEXT unten anpassen.

export const TEXT = {
  club: "KuHstall e.V.",
  phoneLabel: "Tel.",
  mobileLabel: "Mobil",
  mailLabel: "E-Mail",
  webLabel: "Web",
  web: "https://www.kuhstall-grosspoesna.de",
  webDisplay: "www.kuhstall-grosspoesna.de",
};

const GREEN = "#2e6b30";
export const STYLE = {
  wrapper: "font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.4;color:#333;",
  name: `font-weight:bold;font-size:14px;color:${GREEN};`,
  jobTitle: "color:#555;",
  club: `font-weight:bold;color:${GREEN};margin-top:4px;`,
  contact: "font-size:12px;color:#333;margin-top:4px;",
  link: `color:${GREEN};text-decoration:none;`,
  rule: `border:0;border-top:1px solid ${GREEN};margin:8px 0 0 0;width:320px;height:0;`,
};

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

  const lines = [];
  if (name) lines.push(`<div style="${STYLE.name}">${escapeHtml(name)}</div>`);
  if (jobTitle) lines.push(`<div style="${STYLE.jobTitle}">${escapeHtml(jobTitle)}</div>`);
  lines.push(`<div style="${STYLE.club}">${escapeHtml(TEXT.club)}</div>`);

  const contact = [];
  const phoneLine = (label, number) => {
    const href = telHref(number);
    const shown = escapeHtml(number);
    return `${escapeHtml(label)} ${href ? `<a href="${escapeHtml(href)}" style="${STYLE.link}">${shown}</a>` : shown}`;
  };
  if (phone) contact.push(phoneLine(TEXT.phoneLabel, phone));
  if (mobile && mobile !== phone) contact.push(phoneLine(TEXT.mobileLabel, mobile));
  if (mail) {
    contact.push(
      `${escapeHtml(TEXT.mailLabel)} <a href="mailto:${escapeHtml(mail)}" style="${STYLE.link}">${escapeHtml(mail)}</a>`
    );
  }
  contact.push(
    `${escapeHtml(TEXT.webLabel)} <a href="${escapeHtml(TEXT.web)}" style="${STYLE.link}">${escapeHtml(TEXT.webDisplay)}</a>`
  );
  lines.push(`<div style="${STYLE.contact}">${contact.join("<br>")}</div>`);

  const eventsHtml = typeof options.eventsHtml === "string" ? options.eventsHtml.trim() : "";
  const hasEvents = eventsHtml !== "" && options.eventCount !== 0;
  if (hasEvents) {
    lines.push(`<hr style="${STYLE.rule}">`);
    lines.push(eventsHtml);
  }

  return `<div style="${STYLE.wrapper}">${lines.join("")}</div>`;
}
