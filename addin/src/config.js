// Zentrale Konfiguration des Add-ins – die EINZIGE Stelle im Quellcode mit Konto-/App-Werten.
// Die Platzhalter GITHUB_USER und ADDIN_CLIENT_ID ersetzt `node scripts/configure.mjs`
// (gleichzeitig hier und in addin/manifest.xml). Danach `npm run build:addin`.

export const GITHUB_USER = "alfredwinterkuhstall";
export const ADDIN_CLIENT_ID = "720285e0-cd65-468d-95e5-662b12210274";

// Basis-URL von GitHub Pages (Ordner /docs des Repositorys "veranstaltungswerbung").
export const BASE_URL = `https://${GITHUB_USER}.github.io/veranstaltungswerbung/`;
export const EVENTS_URL = `${BASE_URL}events.json`;

// Anmeldung (Nested App Authentication) – fest auf den Mandanten des Vereins.
export const AUTHORITY = "https://login.microsoftonline.com/db7627de-8612-48b8-bf74-4d0e328b10d2"; // Mandant KuHstall
export const GRAPH_SCOPES = ["User.Read"];
export const GRAPH_ME_URL =
  "https://graph.microsoft.com/v1.0/me?$select=displayName,jobTitle,mobilePhone,businessPhones,mail";

// Zeitlimits in Millisekunden (Event-Handler dürfen insgesamt nur kurz laufen).
export const EVENTS_TIMEOUT_MS = 3000;
export const GRAPH_TIMEOUT_MS = 5000;

// Markierung für die Exchange-Auffangregel (siehe SCHNITTSTELLEN.md).
export const MARKER_HEADER = "X-Kuhstall-Signatur";
export const MARKER_VALUE = "addin";
