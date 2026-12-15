# Einrichtung – Schritt für Schritt (für den Microsoft-365-Admin)

Diese Anleitung führt durch alles, was einmalig von Hand erledigt werden muss. Danach läuft der Rest automatisch.
Die Schritte setzen eine Anmeldung bei Microsoft bzw. GitHub voraus und werden deshalb **von dir** ausgeführt;
Claude bereitet Dateien und Befehle vor und hilft bei jedem Schritt.

**Reihenfolge und Zeitbedarf (grob):**

| # | Schritt | Dauer |
|---|---|---|
| 1 | Personendaten in Microsoft 365 pflegen | 5 Min. pro Person |
| 2 | GitHub-Konto und Repository, GitHub Pages einschalten | 15 Min. |
| 3 | App-Registrierung für das Add-in (Microsoft Entra) | 10 Min. |
| 4 | Projekt konfigurieren, bauen und hochladen | 10 Min. (mit Claude) |
| 5 | Add-in für das Testpostfach verteilen | 5 Min. + bis zu 24 Std. Wartezeit |
| 6 | App-Registrierung für die Exchange-Auffangregel | 15 Min. |
| 7 | GitHub-Secrets eintragen, Automatisierung starten | 10 Min. |
| 8 | Testen in Outlook im Web | 20 Min. |
| 9 | Für alle freischalten | 5 Min. |

---

## 1. Personendaten in Microsoft 365 pflegen

Die einheitliche Signatur übernimmt Name, Funktion und Telefon aus dem Microsoft-365-Konto der jeweiligen Person.

1. <https://admin.microsoft.com> → **Benutzer** → **Aktive Benutzer** → Person anklicken.
2. **Kontaktinformationen verwalten** → ausfüllen:
   - **Anzeigename**, so wie er in der Signatur stehen soll (z. B. „Erika Musterfrau“)
   - **Position** (Feld „Position“ / *Job title*), z. B. „Vorstand“ oder „Leitung Botanischer Garten“
   - **Telefon (geschäftlich)**, optional **Mobiltelefon**
3. Speichern. Änderungen erscheinen in der Signatur meist nach wenigen Minuten, spätestens nach einigen Stunden.

> Leere Felder werden in der Signatur einfach weggelassen. Ob die Mobilnummer erscheinen soll, ist noch zu
> entscheiden (siehe offene Punkte am Ende).

## 2. GitHub-Konto, Repository, GitHub Pages

GitHub hostet kostenlos die Termindaten, das Add-in und die tägliche Automatisierung.

1. Konto anlegen auf <https://github.com/signup>, am besten mit einer Vereinsadresse (z. B. info@…).
2. Neues Repository: **New repository** → Name `veranstaltungswerbung` → Sichtbarkeit **Public**.
   - *Warum öffentlich?* GitHub Pages ist im kostenlosen Tarif nur für öffentliche Repositorys verfügbar. Im
     Repository liegen **keine** Passwörter oder Personendaten: Zugangsdaten stehen in verschlüsselten
     GitHub-Secrets, Personendaten holt das Add-in erst beim Schreiben der Mail.
3. Den Projektordner hochladen (Schritt 4 – das erledigen wir gemeinsam).
4. Im Repository: **Settings** → **Pages** → *Source*: **Deploy from a branch** → Branch **main**, Ordner **/docs** → **Save**.
   Nach 1–2 Minuten ist die Seite unter `https://<dein-github-name>.github.io/veranstaltungswerbung/` erreichbar.
5. **Settings** → **Actions** → **General** → *Workflow permissions*: **Read and write permissions** → **Save**
   (damit die tägliche Aktion die Termindaten aktualisieren darf).

## 3. App-Registrierung für das Add-in (Microsoft Entra)

Das Add-in darf damit beim Schreiben einer Mail Name, Funktion und Telefon der angemeldeten Person aus
Microsoft 365 lesen (nur die eigenen Daten, nur im Speicher). Im Folgenden steht `<github-name>` für deinen
GitHub-Kontonamen **in Kleinbuchstaben**.

1. <https://entra.microsoft.com> → **Identität** → **Anwendungen** → **App-Registrierungen** → **Neue Registrierung**
   - Name: `KuHstall-Signatur Add-in`
   - Kontotypen: **Konten in einem beliebigen Organisationsverzeichnis (mehrinstanzenfähig)**
     *(passt zur Einstellung `AUTHORITY` in `addin/src/config.js`)*
   - Umleitungs-URI: Plattform **Single-Page-Anwendung (SPA)**, Wert genau `brk-multihub://<github-name>.github.io`
     (ohne Pfad, ohne `/` am Ende) → **Registrieren**
   - **Anwendungs-ID (Client-ID)** notieren.
2. **API-Berechtigungen** → **Berechtigung hinzufügen** → **Microsoft Graph** → **Delegierte Berechtigungen** →
   `User.Read`, `openid`, `profile` → hinzufügen → **Administratorzustimmung für … erteilen** → Ja.
3. **Eine API verfügbar machen** → bei *Anwendungs-ID-URI* **Hinzufügen** → Wert
   `api://<github-name>.github.io/<Client-ID>` → Speichern.

## 4. Projekt konfigurieren, bauen, hochladen

Das erledigt Claude, sobald GitHub-Name und Client-ID bekannt sind. Zur Nachvollziehbarkeit:

```powershell
npm install
node scripts/configure.mjs --github-user <github-name> --client-id <Client-ID>
npm run build:addin
npm test
```

`configure.mjs` trägt beide Werte in `addin/src/config.js` und `addin/manifest.xml` ein; `build:addin` erzeugt
die Dateien in `docs/addin/`. Danach wird der Ordner per `git` ins Repository hochgeladen. Beim ersten Hochladen
öffnet sich **am PC** ein GitHub-Anmeldefenster, in dem du dich selbst anmeldest. Nach 1–2 Minuten prüfen, ob
`https://<github-name>.github.io/veranstaltungswerbung/events.json` im Browser die Termine zeigt.

Vorschau der fertigen Signatur ohne Outlook: `docs/signature-preview.html` im Browser öffnen
(neu erzeugen mit `npm run preview:signature`).

## 5. Add-in für das Testpostfach verteilen

Ereignisbasierte Add-ins (die von selbst beim Verfassen starten) funktionieren nur, wenn der Admin sie zentral verteilt.

1. <https://admin.microsoft.com> → **Einstellungen** → **Integrierte Apps** → **Benutzerdefinierte Apps hochladen**.
2. App-Typ **Office-Add-in** → **Manifestdatei hochladen** → `addin/manifest.xml` auswählen.
3. **Benutzer zuweisen**: zunächst **nur dich selbst** (Testpostfach) → weiter → **Bereitstellung abschließen**.
4. Warten: Bis das Add-in in Outlook erscheint, kann es **bis zu 24 Stunden** dauern (oft deutlich schneller).
   Danach Outlook im Web neu laden.

## 6. App-Registrierung für die Exchange-Auffangregel

Die tägliche GitHub-Aktion meldet sich mit einem Zertifikat (statt Passwort) bei Exchange Online an und
aktualisiert die Regel „Kuhstall – Veranstaltungen (Auffangnetz)“.

1. **Zertifikat erzeugen** (am PC im Projektordner, PowerShell):
   ```powershell
   .\exchange\New-ExchangeAppCertificate.ps1
   ```
   Ergebnis im Ordner `exchange\zertifikat\` (wird nie hochgeladen): `kuhstall-exo.cer`, `kuhstall-exo.pfx`,
   `kuhstall-exo.pfx.base64.txt`, `kuhstall-exo.passwort.txt`. Gültig 2 Jahre.
2. <https://entra.microsoft.com> → **Identität** → **Anwendungen** → **App-Registrierungen** → **Neue Registrierung**
   - Name: `KuHstall Exchange-Regel`
   - Kontotypen: **Nur Konten in diesem Organisationsverzeichnis**
   - Umleitungs-URI: leer lassen → **Registrieren**
   - **Anwendungs-ID (Client-ID)** notieren → wird `EXO_APP_ID`.
3. In der App: **Zertifikate & Geheimnisse** → Reiter **Zertifikate** → **Zertifikat hochladen** → `kuhstall-exo.cer`.
4. **API-Berechtigungen** → **Berechtigung hinzufügen** → Reiter **Von meiner Organisation verwendete APIs** →
   `Office 365 Exchange Online` suchen → **Anwendungsberechtigungen** → `Exchange.ManageAsApp` anhaken →
   **Berechtigungen hinzufügen** → **Administratorzustimmung für … erteilen** → Ja.
5. Rolle zuweisen: Entra → **Identität** → **Rollen und Administratoren** → **Exchange-Administrator** →
   **Zuweisungen hinzufügen** → nach `KuHstall Exchange-Regel` suchen → auswählen → hinzufügen.
6. Domänenname notieren: Entra → **Übersicht** → **Primäre Domäne**, z. B. `kuhstall.onmicrosoft.com`
   → wird `EXO_ORGANIZATION` (die `….onmicrosoft.com`-Adresse verwenden).

## 7. GitHub-Secrets eintragen und Automatisierung starten

GitHub → Repository → **Settings** → **Secrets and variables** → **Actions**.

**Reiter „Secrets“ → New repository secret** (Werte werden verschlüsselt gespeichert und sind danach nicht mehr lesbar):

| Name | Wert |
|---|---|
| `EXO_APP_ID` | Anwendungs-ID aus Schritt 6.2 |
| `EXO_ORGANIZATION` | z. B. `kuhstall.onmicrosoft.com` (Schritt 6.6) |
| `EXO_CERT_PFX_BASE64` | gesamter Inhalt von `exchange\zertifikat\kuhstall-exo.pfx.base64.txt` |
| `EXO_CERT_PASSWORD` | Inhalt von `exchange\zertifikat\kuhstall-exo.passwort.txt` |

**Reiter „Variables“ → New repository variable** (nur für die Testphase):

| Name | Wert |
|---|---|
| `EXO_TEST_SENDER` | Adresse des Testpostfachs – solange gesetzt, gilt die Auffangregel nur für diesen Absender |

Danach: **Actions** → **Veranstaltungen aktualisieren** → **Run workflow**. Beide Schritte („Termine abrufen“,
„Exchange-Regel aktualisieren“) sollten grün werden. Kontrolle im Exchange Admin Center
<https://admin.exchange.microsoft.com> → **Nachrichtenfluss** → **Regeln**. Exchange braucht nach einer
Änderung erfahrungsgemäß bis zu ca. 30 Minuten, bis die Regel greift.

Anschließend die Dateien aus `exchange\zertifikat\` an einem sicheren Ort ablegen (z. B. Passwortmanager) und
lokal löschen. **Erinnerung in 23 Monaten:** Zertifikat erneuern (Schritt 6.1, 6.3 und Secrets aktualisieren).

Ohne diese Secrets läuft die Aktion trotzdem: Sie aktualisiert dann nur die Termindaten für das Add-in und
überspringt die Exchange-Regel mit einem Hinweis.

## 8. Testen in Outlook im Web

Anmelden auf <https://outlook.office.com> mit dem Testpostfach. Für jeden Punkt notieren: ✅ / ❌ + Bemerkung.

| # | Test | Erwartung |
|---|---|---|
| 1 | **Neue E-Mail** öffnen | Vereinssignatur mit deinem Namen/Funktion/Telefon und darunter die Terminliste erscheint nach 1–3 Sekunden im Entwurf. Die alte persönliche Signatur erscheint **nicht** zusätzlich. |
| 2 | Mail an eine **externe Adresse** senden (z. B. private Mail) | Signatur + Termine kommen genau **einmal** an. |
| 3 | Auf diese Mail **antworten** (aus dem privaten Postfach) und dann im Testpostfach **darauf antworten** | Neue Signatur steht oben unter deiner Antwort, nicht doppelt. |
| 4 | **Weiterleiten** | wie 3 |
| 5 | Mail an eine **interne Vereinsadresse** | Signatur + Termine einmal vorhanden |
| 6 | Terminliste prüfen | Höchstens 5 Termine, keine vergangenen, Links führen zur richtigen Veranstaltungsseite |
| 7 | Auffangnetz: Mail vom **Handy mit der iPhone-/Android-Mail-App** (nicht Outlook-App) senden | Terminblock wird vom Server unten angehängt |
| 8 | Outlook-App auf dem Handy: neue Mail | Vereinssignatur **ohne** Terminliste im Entwurf; beim Empfänger hängt der Server die Terminliste unten an (die Outlook-App kann die Markierung nicht setzen). |
| 9 | Klassisches Outlook am PC: neue Mail | wie 1 |

## 9. Für alle freischalten

1. Admin Center → **Integrierte Apps** → Add-in → **Benutzer** → **Gesamte Organisation**.
2. GitHub → Repository → **Settings** → **Secrets and variables** → **Actions** → **Variables** →
   `EXO_TEST_SENDER` löschen. Ab dem nächsten Lauf gilt die Auffangregel für alle.
3. Allen Mitgliedern kurz Bescheid geben: Die persönliche Outlook-Signatur wird ab jetzt durch die
   Vereinssignatur ersetzt; Name/Funktion/Telefon pflegt der Admin.

## Notfall: alles abschalten

- **Add-in**: Admin Center → Integrierte Apps → Add-in → **Entfernen** oder Benutzer abwählen.
- **Auffangregel**: Exchange Admin Center <https://admin.exchange.microsoft.com> → **Nachrichtenfluss** →
  **Regeln** → „Kuhstall – Veranstaltungen (Auffangnetz)“ → **Deaktivieren**. Zusätzlich in GitHub unter
  **Actions** den Workflow deaktivieren, sonst schaltet ihn der nächste Lauf wieder ein.

## Offene Punkte / bekannte Grenzen

- **Mobilnummer in der Signatur?** Die Vorlage zeigt derzeit das geschäftliche Telefon und, falls gepflegt, die
  Mobilnummer. Falls private Handynummern dort stehen, vorher klären oder in `addin/src/signature-template.js` abschalten.
- **Klassisches Outlook / Outlook-App:** Ob die Anmeldung für Funktion und Telefon dort klappt, zeigt erst der
  Test. Falls nicht, erscheinen nur Name und E-Mail-Adresse.
- **Antworten über das Auffangnetz:** Der vom Server angehängte Block steht unter dem zitierten Verlauf.
- **Die alte persönliche Outlook-Signatur** wird vom Add-in unterdrückt; sie bleibt aber gespeichert und kommt zurück,
  wenn das Add-in entfernt wird.
