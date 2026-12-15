// Personendaten für die Signatur: Microsoft Graph /me über Nested App Authentication (NAA),
// Rückfall auf Office.context.mailbox.userProfile. Daten bleiben ausschließlich im Speicher.

import { createNestablePublicClientApplication } from "@azure/msal-browser";
import { ADDIN_CLIENT_ID, AUTHORITY, GRAPH_SCOPES, GRAPH_ME_URL, GRAPH_TIMEOUT_MS } from "./config.js";
import { withTimeout } from "./util.js";

let pcaPromise = null;

function getPca() {
  if (!pcaPromise) {
    pcaPromise = createNestablePublicClientApplication({
      auth: { clientId: ADDIN_CLIENT_ID, authority: AUTHORITY },
      // Nur Arbeitsspeicher: kein localStorage (fehlt in der JS-only-Runtime) und keine Ablage von Tokens.
      cache: { cacheLocation: "memoryStorage" },
    }).catch((e) => {
      pcaPromise = null;
      throw e;
    });
  }
  return pcaPromise;
}

function profileFallback() {
  const p = Office.context.mailbox.userProfile || {};
  return { displayName: p.displayName || "", mail: p.emailAddress || "", source: "userProfile" };
}

function naaSupported() {
  try {
    return Office.context.requirements.isSetSupported("NestedAppAuth", "1.1");
  } catch {
    return false;
  }
}

async function fromGraph() {
  const pca = await getPca();
  // Nur still – im Event-Handler ist keine Benutzerinteraktion erlaubt.
  const auth = await pca.acquireTokenSilent({ scopes: GRAPH_SCOPES });
  const res = await fetch(GRAPH_ME_URL, { headers: { Authorization: `Bearer ${auth.accessToken}` } });
  if (!res.ok) throw new Error(`Graph /me: HTTP ${res.status}`);
  const me = await res.json();
  return {
    displayName: me.displayName || "",
    jobTitle: me.jobTitle || "",
    phone: (Array.isArray(me.businessPhones) && me.businessPhones[0]) || "",
    mobilePhone: me.mobilePhone || "",
    mail: me.mail || "",
    source: "graph",
  };
}

/** Liefert immer ein Personenobjekt (nie eine Ausnahme). */
export async function getPerson() {
  const fallback = profileFallback();
  if (!naaSupported() || /^ADDIN_CLIENT_ID$/.test(ADDIN_CLIENT_ID)) return fallback;
  try {
    const me = await withTimeout(fromGraph(), GRAPH_TIMEOUT_MS, "Graph");
    return {
      ...me,
      displayName: me.displayName || fallback.displayName,
      mail: me.mail || fallback.mail,
    };
  } catch (e) {
    console.warn("Kuhstall-Signatur: Graph nicht verfügbar, nutze userProfile.", e && e.message);
    return fallback;
  }
}
