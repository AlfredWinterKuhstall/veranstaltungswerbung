# Veranstaltungswerbung – Terminliste in der E-Mail-Signatur

Unter jeder E-Mail aus dem Microsoft-365-Konto von KuHstall e.V. stehen eine einheitliche Vereinssignatur und
die **5 nächsten Veranstaltungen** von <https://www.kuhstall-grosspoesna.de/veranstaltungen>.

## So funktioniert es

1. **Termine holen** – `scripts/fetch-events.mjs` liest täglich die Veranstaltungsseite (Wix) und schreibt
   `docs/events.json` (Daten + fertiger HTML-/Text-Block). Läuft automatisch als GitHub-Action.
2. **Outlook-Add-in** (Hauptweg) – setzt beim Öffnen jedes Entwurfs (neu, Antwort, Weiterleitung) die
   Vereinssignatur mit Name/Funktion/Telefon aus Microsoft 365 und die Terminliste ein. Sichtbar beim Schreiben.
   Markiert die Mail mit dem Header `X-Kuhstall-Signatur: addin`.
3. **Exchange-Regel** (Auffangnetz) – hängt den Terminblock an alle Mails **ohne** diese Markierung an
   (z. B. iPhone-Mail-App). Wird täglich von der GitHub-Action aktualisiert.

## Ordner

| Pfad | Inhalt |
|---|---|
| `scripts/` | Termine holen, Konfiguration, Vorschau |
| `addin/` | Quellcode und Manifest des Outlook-Add-ins |
| `docs/` | Wird über GitHub Pages veröffentlicht: `events.json`, gebautes Add-in |
| `exchange/` | PowerShell für die Auffangregel und das Zertifikat |
| `.github/workflows/` | tägliche Automatisierung |

## Dokumente

- [PLAN.md](PLAN.md) – Ziel, Entscheidungen, Architektur
- [ANLEITUNG.md](ANLEITUNG.md) – Schritt für Schritt: was der Admin einrichten muss
- [SCHNITTSTELLEN.md](SCHNITTSTELLEN.md) – feste Namen, Pfade, Secrets

## Lokal ausprobieren

```powershell
node scripts/fetch-events.mjs
```
