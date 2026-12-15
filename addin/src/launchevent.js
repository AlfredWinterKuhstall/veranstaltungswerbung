// Event-Handler für OnNewMessageCompose (neue Mail, Antwort, Weiterleitung).
// Wird zweimal gebündelt: launchevent.js (HTML-Runtime: Web, neues Outlook, mobil) und
// launchevent-jsruntime.js (JS-only-Runtime des klassischen Outlook für Windows). Kein DOM, kein localStorage.
//
// Requirement Sets: Mailbox 1.10 (Event-based Activation, body.setSignatureAsync,
// item.disableClientSignatureAsync), Mailbox 1.8 (item.internetHeaders), NestedAppAuth 1.1 (optional).
// Outlook mobil meldet nur Mailbox 1.5, unterstützt aber setSignatureAsync/disableClientSignatureAsync
// im Event-Handler ausdrücklich – deshalb prüfen wir Methoden, nicht nur Requirement Sets.

import { buildSignatureHtml } from "./signature-template.js";
import { loadEvents } from "./events.js";
import { getPerson } from "./person.js";
import { officeAsync } from "./util.js";
import { MARKER_HEADER, MARKER_VALUE } from "./config.js";

async function trySetMarkerHeader(item) {
  if (!item.internetHeaders || typeof item.internetHeaders.setAsync !== "function") return false;
  try {
    await officeAsync((cb) => item.internetHeaders.setAsync({ [MARKER_HEADER]: MARKER_VALUE }, cb));
    return true;
  } catch (e) {
    console.warn("Kuhstall-Signatur: Header nicht gesetzt.", e && e.message);
    return false;
  }
}

async function removeMarkerHeader(item) {
  try {
    await officeAsync((cb) => item.internetHeaders.removeAsync([MARKER_HEADER], cb));
  } catch {
    /* egal */
  }
}

export async function onNewMessageComposeHandler(event) {
  try {
    const item = Office.context.mailbox.item;
    const [events, person] = await Promise.all([loadEvents(), getPerson()]);

    // Header nur setzen, wenn wir den Terminblock selbst liefern können. Sonst (events.json nicht
    // erreichbar, Header-API fehlt – z. B. Outlook mobil) lassen wir den Block weg und überlassen
    // ihn der Exchange-Auffangregel. So erscheint er nie doppelt und nie gar nicht.
    const markerSet = events !== null && (await trySetMarkerHeader(item));
    const html = buildSignatureHtml(person, markerSet ? { eventsHtml: events.html, eventCount: events.count } : {});

    if (typeof item.disableClientSignatureAsync === "function") {
      try {
        await officeAsync((cb) => item.disableClientSignatureAsync(cb));
      } catch (e) {
        console.warn("Kuhstall-Signatur: Client-Signatur nicht deaktiviert.", e && e.message);
      }
    }

    try {
      await officeAsync((cb) => item.body.setSignatureAsync(html, { coercionType: Office.CoercionType.Html }, cb));
    } catch (e) {
      if (markerSet) await removeMarkerHeader(item);
      throw e;
    }
  } catch (e) {
    console.error("Kuhstall-Signatur: Fehler im Handler.", e && e.message);
  } finally {
    event.completed();
  }
}

// Registrierung – Name muss mit FunctionName im Manifest übereinstimmen.
if (typeof Office !== "undefined") {
  Office.onReady && Office.onReady();
  Office.actions.associate("onNewMessageComposeHandler", onNewMessageComposeHandler);
}
