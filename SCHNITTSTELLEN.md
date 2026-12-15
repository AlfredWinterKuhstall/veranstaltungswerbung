# Gemeinsame Festlegungen (für alle Bausteine verbindlich)

| Was | Wert |
|---|---|
| GitHub-Repository | `AlfredWinterKuhstall/veranstaltungswerbung` (Pages: `alfredwinterkuhstall.github.io`, per `configure.mjs` eingetragen) |
| GitHub Pages | Quelle: Branch `main`, Ordner `/docs` → Basis-URL `https://GITHUB_USER.github.io/veranstaltungswerbung/` |
| Termindaten | `docs/events.json` (erzeugt von `scripts/fetch-events.mjs`; Felder `generated`, `count`, `events[]` mit `title`, `start` (ISO, UTC), `end`, `location`, `url`, sowie fertige `html` und `text`) |
| Add-in-Dateien | `docs/addin/` (öffentlich über Pages), Quellcode in `addin/src/`, Manifest `addin/manifest.xml` |
| Markierung „Add-in hat signiert“ | Internet-Header `X-Kuhstall-Signatur: addin` (gesetzt vom Add-in über `item.internetHeaders.setAsync`) |
| Exchange-Auffangregel | Name `Kuhstall – Veranstaltungen (Auffangnetz)`; hängt `html` aus `events.json` an; Ausnahme: Header `X-Kuhstall-Signatur` enthält `addin` |
| GitHub-Secrets (Exchange) | `EXO_APP_ID`, `EXO_ORGANIZATION` (z. B. `kuhstall.onmicrosoft.com`), `EXO_CERT_PFX_BASE64`, `EXO_CERT_PASSWORD` |
| GitHub-Variable (Testphase) | `EXO_TEST_SENDER` – wenn gesetzt, gilt die Regel nur für diesen Absender |
| Entra-App für das Add-in (Graph `/me`) | Client-ID als Platzhalter `ADDIN_CLIENT_ID` in `addin/src/config.js`; Berechtigung `User.Read` (delegiert) |
| Zeitzone | `Europe/Berlin`, Termine ab heute 00:00 Uhr |
