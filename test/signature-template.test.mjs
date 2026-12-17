import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSignatureHtml, escapeHtml } from "../addin/src/signature-template.js";

const EVENTS = '<div id="events">Termine</div>';

test("escapeHtml maskiert Sonderzeichen", () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  assert.equal(escapeHtml(undefined), "");
});

test("Personendaten werden escaped", () => {
  const html = buildSignatureHtml({
    displayName: "<script>alert(1)</script>",
    jobTitle: "Kasse & Finanzen",
    mail: 'x"@example.org',
  });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(html.includes("Kasse &amp; Finanzen"));
  assert.ok(html.includes("mailto:x&quot;@example.org"));
});

test("vollständige Signatur enthält alle Felder und den Terminblock", () => {
  const html = buildSignatureHtml(
    { displayName: "Max Mustermann", jobTitle: "Vorstand", phone: "+49 341 123", mail: "max@example.org" },
    { eventsHtml: EVENTS, eventCount: 2 }
  );
  for (const s of ["Max Mustermann", "Vorstand", "KuHstall e.V.", "tel:+49341123", "mailto:max@example.org", "https://www.kuhstall-grosspoesna.de", EVENTS]) {
    assert.ok(html.includes(s), `fehlt: ${s}`);
  }
  assert.ok(html.includes("#2e6b30"));
});

test("leere Felder entfallen sauber", () => {
  const html = buildSignatureHtml({ displayName: "Erika", jobTitle: "  ", phone: "", mail: "" });
  assert.ok(html.includes("Erika"));
  assert.ok(!html.includes("Tel."));
  assert.ok(!html.includes("Mobil"));
  assert.ok(!html.includes("mailto:"));
  assert.ok(!html.includes("font-weight:bold;\"></span>"), "kein leeres Funktionsfeld");
  assert.ok(!/<div[^>]*><\/div>/.test(html), "keine leeren Elemente");
  assert.ok(html.includes("KuHstall e.V."));
});

test("ohne Personendaten bleibt nur die Vereinszeile", () => {
  const html = buildSignatureHtml();
  assert.ok(html.includes("KuHstall e.V."));
  assert.ok(html.includes("www.kuhstall-grosspoesna.de"));
});

test("kein Terminblock bei 0 Terminen", () => {
  const html = buildSignatureHtml({ displayName: "Max" }, { eventsHtml: EVENTS, eventCount: 0 });
  assert.ok(!html.includes(EVENTS));
  assert.ok(!html.includes("<hr"));
});

test("kein Terminblock bei leerem oder fehlendem HTML", () => {
  assert.ok(!buildSignatureHtml({ displayName: "Max" }, { eventsHtml: "", eventCount: 3 }).includes("<hr"));
  assert.ok(!buildSignatureHtml({ displayName: "Max" }).includes("<hr"));
});

test("Mobilnummer wird nicht doppelt gezeigt", () => {
  const html = buildSignatureHtml({ displayName: "Max", phone: "0171 1", mobilePhone: "0171 1" });
  assert.ok(!html.includes("Mobil"));
});

test("Aufbau wie Vereinssignatur: Gruß, Logo, Leitspruch, Vereinsangaben", () => {
  const html = buildSignatureHtml({ displayName: "Petra", jobTitle: "Geschäftsführerin", phone: "034297 / 1401-12", mail: "p@example.org" });
  for (const s of ["Mit freundlichen Grüßen<br>Petra", "addin/assets/kuhstall-logo.png", "KULTUR FÜR ALLE UND KULTUR VON ALLEN", "Hauptstraße 19", "04463 Großpösna", "Henry Hüttel", "AG Borna VR 620", "Geschäftsführerin", "Tel: <a", "Mail: <a"]) {
    assert.ok(html.includes(s), `fehlt: ${s}`);
  }
  assert.ok(html.indexOf("kuhstall-logo") < html.indexOf("KULTUR") && html.indexOf("VR 620") < html.indexOf("Geschäftsführerin"));
});
