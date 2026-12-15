# Veranstaltungswerbung – Projektplan (Entwurf, 12.12.2026)

## Ziel

Unter jeder E-Mail, die Vereinsmitglieder über das Microsoft-365-Konto des Vereins senden, erscheinen zusätzlich
zur Signatur die **5 nächsten Veranstaltungen** des Vereins. Jede Veranstaltung bekommt eine Zeile, zum Beispiel:

> 18.12.2026 · Weihnachtskonzert · Gemeindehaus Musterstadt

- Quelle: die Veranstaltungsseite der Vereins-Webseite
- Stichtag ist immer das aktuelle Datum: Vergangene Veranstaltungen fallen automatisch weg.
- Das Ganze läuft vollautomatisch, in Outlook im Web und in Outlook auf dem PC.
- Getestet wird zuerst nur mit Outlook im Web.

## Bausteine

```
Vereins-Webseite ──(täglich lesen)──► Veranstaltungs-Feed (JSON) ──► Einfügen in die Mail
                                                                     (Variante A oder B)
```

### Baustein 1: Veranstaltungsdaten (für beide Varianten nötig)

- Prüfen, ob die Webseite die Termine schon maschinenlesbar anbietet (z. B. WordPress-Plugin mit Schnittstelle,
  iCal-Feed oder RSS).
- Falls nicht, liest ein kleines Skript die Veranstaltungsseite täglich aus und erzeugt eine Datei `events.json`
  mit Datum, Name, Ort und Link.
- Das Skript läuft automatisch, etwa als zeitgesteuerte GitHub-Action oder Azure-Funktion, und braucht keinen
  eigenen Server.

### Baustein 2: Einfügen in die E-Mail – zwei Varianten

| | **A: Outlook-Add-in** (ereignisbasiert) | **B: Exchange-Nachrichtenflussregel** (serverseitig) |
|---|---|---|
| Wie | Ein zentral verteiltes Add-in setzt beim Verfassen einer Mail automatisch die Signatur samt Terminliste. | Der Mailserver hängt beim Versand einen HTML-Block an. Ein Skript aktualisiert diesen Block täglich. |
| Für den Absender sichtbar | Ja, schon beim Schreiben | Nein, erst beim Empfänger |
| Position | Direkt unter der Signatur | Ganz am Ende der Mail, bei Antworten also unter dem zitierten Verlauf |
| Outlook im Web / neues Outlook | Ja | Ja |
| Klassisches Outlook (PC) | Ja, ab aktuellem Microsoft 365 Apps. Nicht mit Outlook 2016/2019 als Kaufversion. | Ja, jede Version |
| Smartphone (Outlook-App, iPhone-Mail) | Teilweise | Ja, alle Programme |
| Persönliche Signaturen | Das Add-in **ersetzt** die Signatur und muss daher Name, Funktion usw. selbst erzeugen, also zentral verwaltete Signaturen. | Bleiben, wie sie sind; der Terminblock kommt zusätzlich darunter. |
| Aufwand | Höher: Add-in entwickeln, auf einer HTTPS-Seite hosten, im Admin Center verteilen | Geringer: Regel einmal anlegen, Aktualisierung per Skript |

**Entscheidung (Vorschlag, 12.12.2026): Variante B.** Begründung: Jede Person pflegt ihre Signatur selbst, es
wird auch vom Handy gesendet, und Antworten sowie interne Mails sollen die Termine ebenfalls enthalten. Das deckt
nur die serverseitige Regel zuverlässig ab.

Folgen von B, die man kennen sollte:
- Bei Antworten steht der Terminblock ganz unten, unter dem zitierten Verlauf. In langen Verläufen sammeln sich
  dadurch ältere Terminblöcke im Zitat.
- Im Postausgang bzw. in „Gesendete Elemente“ sieht der Absender den Block nicht, nur die Empfänger sehen ihn.

**Nachtrag 12.12.2026:** Dass der Block im Entwurf unsichtbar ist, ist für den Nutzer ein Problem. Neuer Vorschlag:
**Kombination A + B**.
- **Add-in (A)** für Outlook am PC, Outlook im Web und die Outlook-App auf dem Handy. Es setzt beim Öffnen jedes
  neuen Entwurfs, auch bei Antworten und Weiterleitungen, die Signatur samt Terminliste ein, sichtbar und noch
  bearbeitbar. Dabei fügt es eine unsichtbare Markierung ein.
- **Serverregel (B)** als Auffangnetz: Sie hängt den Block nur an Mails ohne diese Markierung an, etwa aus der
  iPhone-Mail-App oder wenn das Add-in einmal nicht lief. So erscheint der Block nie doppelt.
- **Entschieden (12.12.2026): Kombination A + B, einheitliche Signatur.** Eine gemeinsame Vereinsvorlage übernimmt
  Name, Funktion und Telefon automatisch aus dem Microsoft-365-Konto der jeweiligen Person. Diese Angaben müssen
  im Admin Center gepflegt sein.

## Architektur (Stand 12.12.2026)

```
Wix-Webseite /veranstaltungen
      │  GitHub-Action, täglich: scripts/fetch-events.mjs
      ▼
events.json + Terminblock-HTML  ──► GitHub Pages (öffentlich, nur Vereinstermine)
      │                                   │
      │                                   ▼
      │                       Outlook-Add-in (ebenfalls auf GitHub Pages):
      │                       Vorlage + Daten aus Microsoft Graph (/me) + Termine
      ▼
GitHub-Action, täglich: aktualisiert die Exchange-Regel (Auffangnetz, Ausnahme: Markierung vorhanden)
```

- Personendaten (Name, Funktion, Telefon) holt das Add-in zur Laufzeit über die Anmeldung der Person
  (Microsoft Graph, `/me`). Sie werden **nicht** öffentlich abgelegt.
- Für die Graph-Anmeldung des Add-ins und für die unbeaufsichtigte Exchange-Aktualisierung wird je eine
  App-Registrierung in Microsoft Entra ID benötigt.

## Befunde zur Webseite (12.12.2026)

- `kuhstall-ev.de` leitet auf `www.kuhstall-grosspoesna.de` weiter. Das HTTPS-Zertifikat von `kuhstall-ev.de`
  passt nicht zur Domain (Zertifikat für `dogado.net`), was Browser als Fehler melden. Das betrifft uns nicht direkt,
  sollte aber beim Hoster (dogado) behoben werden.
- Die Seite ist mit **Wix** gebaut, die Termine liegen im Modul **Wix Events**.
- Die Seite `/veranstaltungen` enthält die Termindaten bereits strukturiert im HTML (Start, Ende, Zeitzone, Titel,
  Ort, Link). Ein Skript kann sie ohne Zugangsdaten auslesen.
  - Robustere Alternative: Wix-API-Schlüssel aus dem Wix-Dashboard und Abfrage über die offizielle Wix-Events-Schnittstelle.
- Derzeit sind dort nur **2 kommende Termine** veröffentlicht (12.12.2026 „Hänsel und Gretel“,
  27.01.2027 „Stricken und Häkeln gegen Gewalt an Frauen“, Serientermin). Die Liste hat also oft weniger als 5 Zeilen.

## Ablauf

1. **Klären**: offene Fragen beantworten (siehe unten) und Variante festlegen.
2. **Datenquelle**: Webseite analysieren und `events.json` samt automatischer täglicher Aktualisierung bauen.
3. **Darstellung**: HTML-Block und Textversion für die 5 Zeilen entwerfen und mit dir abstimmen.
4. **Einbau**: Variante A oder B umsetzen, zunächst nur für **ein Testpostfach**.
5. **Test in Outlook im Web**: neue Mail, Antwort, Weiterleitung, interne und externe Empfänger, Tagesübergang.
6. **Test in Outlook am PC**, danach Freigabe für alle Postfächer.
7. **Dokumentation**: was wo läuft und wie man es ändert oder abschaltet.

## Antworten (12.12.2026)

- Webseite: kuhstall-ev.de (siehe Befunde). Wer sie gebaut hat, ist unbekannt.
- Administrator im Microsoft-365-Konto: der Nutzer selbst.
- Signaturen: Jede Person trägt ihre eigene ein.
- Outlook: das Outlook aus dem Microsoft-365-Abo; zusätzlich wird vom Handy gesendet.
- Termine auch bei Antworten und internen Mails: ja.

## Offene Fragen an den Verein (Stand vor den Antworten)

1. Wie lautet die Adresse der Veranstaltungsseite? Mit welchem System ist die Webseite gebaut (WordPress, Jimdo,
   Wix, …), und wer kann sie bearbeiten?
2. Welcher Microsoft-365-Tarif ist es (z. B. Business Basic/Standard, Nonprofit)? Wer ist globaler Administrator?
3. Wie entstehen die Signaturen heute: trägt jede Person ihre eigene ein, oder gibt es eine Vorlage?
4. Gilt das für alle Postfächer, auch Funktionspostfächer? Wie viele Postfächer sind es ungefähr?
5. Welches Outlook läuft auf den PCs: Microsoft 365 Apps (Abo), „neues Outlook“ oder eine Kaufversion
   (2016/2019/2021)? Wird auch vom Smartphone gesendet?
6. Sollen die Terminzeilen auch bei Antworten und Weiterleitungen erscheinen? Und bei Mails innerhalb des Vereins?
7. Soll jede Zeile auf die jeweilige Veranstaltungsseite verlinken? Gibt es eine Überschrift (z. B. „Unsere nächsten
   Veranstaltungen“) und Vorgaben zu Farben und Logo?
8. Was soll erscheinen, wenn weniger als 5 Termine anstehen oder die Webseite nicht erreichbar ist?

## Benötigte Zugänge und Ressourcen

| Was | Wofür | Wer handelt |
|---|---|---|
| Öffentliche Veranstaltungsseite | Daten auslesen | Ich, nur lesend |
| Testpostfach in Outlook im Web | Tests | Du meldest dich an; ich greife nicht auf Passwörter zu |
| Microsoft 365 Admin Center / Exchange Admin Center (globaler Admin oder Exchange-Admin) | Add-in verteilen (A) oder Nachrichtenflussregel anlegen (B) | Du klickst, ich leite Schritt für Schritt an. Alternativ führst du vorbereitete PowerShell-Befehle aus. |
| App-Registrierung in Microsoft Entra ID mit Zertifikat | Nur bei B: Das Skript darf die Regel täglich unbeaufsichtigt aktualisieren. | Du legst sie an, ich bereite alles vor |
| Kostenloses GitHub-Konto (oder Azure) | Skript zeitgesteuert ausführen; bei A zusätzlich die Add-in-Dateien hosten | Du legst es an oder nutzt ein bestehendes |
