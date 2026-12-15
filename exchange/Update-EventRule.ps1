<#
.SYNOPSIS
    Legt die Exchange-Online-Nachrichtenflussregel "Kuhstall – Veranstaltungen (Auffangnetz)" an oder aktualisiert sie.

.DESCRIPTION
    Liest docs/events.json (erzeugt von scripts/fetch-events.mjs) und setzt den fertigen HTML-Terminblock (Feld "html")
    als HTML-Haftungsausschluss (Disclaimer) einer Transportregel. Die Regel ist das Auffangnetz für Mails, die nicht
    über das Outlook-Add-in signiert wurden:
      - Bedingung:  Absender innerhalb der Organisation (-FromScope InOrganization),
                    in der Testphase zusätzlich nur ein bestimmter Absender (-TestSender → -From).
      - Ausnahme:   Header "X-Kuhstall-Signatur" enthält "addin" (das Add-in hat den Block schon eingefügt).
      - Aktion:     Terminblock am Ende anhängen (-ApplyHtmlDisclaimerLocation Append).
    count = 0 (keine kommenden Termine) → Regel wird deaktiviert, nicht gelöscht. Sonst wird sie aktiviert.

    Anmeldung app-only per Zertifikat (Entra-App mit Exchange.ManageAsApp und Rolle "Exchange-Administrator").
    Benötigt das Modul ExchangeOnlineManagement ab Version 3.0; empfohlen PowerShell 7.

.PARAMETER EventsPath
    Pfad zu events.json. Standard: ../docs/events.json relativ zu diesem Skript.
.PARAMETER AppId
    Anwendungs-ID (Client-ID) der Entra-App.
.PARAMETER Organization
    Primäre .onmicrosoft.com-Domäne, z. B. kuhstall.onmicrosoft.com.
.PARAMETER CertificatePfxBase64
    PFX-Datei als Base64-Text (GitHub-Secret EXO_CERT_PFX_BASE64). Zusammen mit -CertificatePassword.
.PARAMETER CertificatePassword
    Passwort der PFX-Datei (String oder SecureString).
.PARAMETER CertificateThumbprint
    Alternative zur PFX: Fingerabdruck eines im Windows-Zertifikatspeicher installierten Zertifikats (nur Windows).
.PARAMETER TestSender
    Wenn gesetzt, gilt die Regel nur für diesen Absender (Testphase). Leer → Bedingung wird entfernt.
.PARAMETER FallbackAction
    Was passiert, wenn Exchange den Block nicht einfügen kann (z. B. S/MIME-signierte oder verschlüsselte Mail).
    Standard: Ignore – siehe Begründung unten.
.PARAMETER DryRun
    Keine Verbindung zu Exchange. Liest nur events.json und zeigt die geplanten Regelparameter samt Regeltext an.
.PARAMETER Disable
    Regel deaktivieren (unabhängig von events.json).

.NOTES
    Warum FallbackAction "Ignore" statt des Exchange-Standards "Wrap"?
      "Wrap" verpackt eine Mail, in die der Block nicht eingefügt werden kann (signiert/verschlüsselt), als Anhang in
      eine neue Nachricht. Der Empfänger bekommt dann statt der Originalmail eine Hülle mit Anhang; die Signatur ist
      aus seiner Sicht nicht mehr direkt prüfbar, und schlägt das Verpacken fehl, wird die Mail gar nicht zugestellt
      (Unzustellbarkeitsbericht). "Reject" würde die Mail immer zurückweisen. Für einen reinen Werbeblock ist es
      richtig, solche Mails unverändert zuzustellen: "Ignore".

.EXAMPLE
    ./Update-EventRule.ps1 -DryRun
.EXAMPLE
    ./Update-EventRule.ps1 -AppId $id -Organization kuhstall.onmicrosoft.com -CertificatePfxBase64 $b64 -CertificatePassword $pw -TestSender test@kuhstall-ev.de
#>
[CmdletBinding(SupportsShouldProcess = $true, DefaultParameterSetName = 'Pfx')]
param(
    [string] $EventsPath,

    [Parameter(ParameterSetName = 'Pfx')]
    [Parameter(ParameterSetName = 'Thumbprint')]
    [string] $AppId,

    [Parameter(ParameterSetName = 'Pfx')]
    [Parameter(ParameterSetName = 'Thumbprint')]
    [string] $Organization,

    [Parameter(ParameterSetName = 'Pfx')]
    [string] $CertificatePfxBase64,

    [Parameter(ParameterSetName = 'Pfx')]
    [object] $CertificatePassword,

    [Parameter(ParameterSetName = 'Thumbprint', Mandatory = $true)]
    [string] $CertificateThumbprint,

    [string] $TestSender,

    [ValidateSet('Ignore', 'Wrap', 'Reject')]
    [string] $FallbackAction = 'Ignore',

    [switch] $DryRun,

    [switch] $Disable
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Verbindliche Festlegungen aus SCHNITTSTELLEN.md
$RuleName = "Kuhstall $([char]0x2013) Veranstaltungen (Auffangnetz)"
$HeaderName = 'X-Kuhstall-Signatur'
$HeaderWord = 'addin'
$MaxDisclaimerLength = 5000   # Exchange: "The maximum number of characters is 5000." (New-TransportRule, ApplyHtmlDisclaimerText)
$RuleComment = 'Automatisch gepflegt von exchange/Update-EventRule.ps1 (GitHub-Action update-events). Änderungen hier werden täglich überschrieben.'

function Write-Info([string] $Message) { Write-Host "[Regel] $Message" }

# Standardpfad erst hier bestimmen ($PSScriptRoot ist im param-Block unter Windows PowerShell 5.1 nicht immer gesetzt)
if (-not $EventsPath) {
    $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
    $EventsPath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($scriptDir, '..', 'docs', 'events.json'))
}

# ---------------------------------------------------------------------------------------------------------------
# 1. Termindaten lesen und Disclaimer-Text vorbereiten
# ---------------------------------------------------------------------------------------------------------------
function Get-DisclaimerHtml {
    param([Parameter(Mandatory)] $Data)

    $html = [string] $Data.html
    # Falls doch ein Dokumentgerüst enthalten ist: nur den Inhalt von <body> bzw. ohne <html>/<head>/<!DOCTYPE> verwenden.
    if ($html -match '(?is)<body[^>]*>(.*)</body>') { $html = $Matches[1] }
    $html = $html -replace '(?is)<!DOCTYPE[^>]*>', '' -replace '(?is)<head>.*?</head>', '' -replace '(?is)</?(html|body|meta)[^>]*>', ''
    $html = $html.Trim()

    if ($html.Length -le $MaxDisclaimerLength) { return $html }

    # Zu lang: kompakte Ersatzfassung aus den Einzeldaten bauen und notfalls Termine von hinten weglassen.
    Write-Warning "Terminblock hat $($html.Length) Zeichen, Exchange erlaubt höchstens $MaxDisclaimerLength. Es wird eine kompakte Fassung erzeugt."
    $enc = { param($s) [System.Net.WebUtility]::HtmlEncode([string] $s) }
    $berlin = $null
    foreach ($id in 'Europe/Berlin', 'W. Europe Standard Time') {
        try { $berlin = [System.TimeZoneInfo]::FindSystemTimeZoneById($id); break } catch { }
    }
    $de = [System.Globalization.CultureInfo]::GetCultureInfo('de-DE')
    $events = @($Data.events)
    for ($n = $events.Count; $n -ge 1; $n--) {
        $rows = foreach ($ev in $events[0..($n - 1)]) {
            $start = [DateTimeOffset]::Parse([string] $ev.start, [System.Globalization.CultureInfo]::InvariantCulture)
            if ($berlin) { $start = [System.TimeZoneInfo]::ConvertTime($start, $berlin) }
            $line = '{0} &middot; <a href="{1}">{2}</a>' -f $start.ToString('dd.MM.yyyy', $de), (& $enc $ev.url), (& $enc $ev.title)
            if ($ev.location) { $line += ' &middot; ' + (& $enc $ev.location) }
            "<div>$line</div>"
        }
        $compact = '<div style="font-family:Arial,sans-serif;font-size:12px;margin-top:12px;"><b>Unsere nächsten Veranstaltungen</b>' + ($rows -join '') + '</div>'
        if ($compact.Length -le $MaxDisclaimerLength) {
            if ($n -lt $events.Count) { Write-Warning "Nur die ersten $n von $($events.Count) Terminen passen in den Block." }
            return $compact
        }
    }
    throw "Der Terminblock passt auch in kompakter Form nicht in $MaxDisclaimerLength Zeichen. Regel bleibt unverändert."
}

if (-not (Test-Path -LiteralPath $EventsPath)) { throw "events.json nicht gefunden: $EventsPath" }
try {
    $data = Get-Content -LiteralPath $EventsPath -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
    throw "events.json ist kein gültiges JSON ($EventsPath): $($_.Exception.Message)"
}
foreach ($field in 'count', 'html', 'events') {
    if (-not ($data.PSObject.Properties.Name -contains $field)) { throw "events.json enthält kein Feld '$field'." }
}

$count = [int] $data.count
$shouldEnable = (-not $Disable) -and ($count -gt 0)
$disclaimer = if ($count -gt 0) { Get-DisclaimerHtml -Data $data } else { '' }

$ruleParams = @{
    FromScope                           = 'InOrganization'
    ExceptIfHeaderContainsMessageHeader = $HeaderName
    ExceptIfHeaderContainsWords         = $HeaderWord
    ApplyHtmlDisclaimerLocation         = 'Append'
    ApplyHtmlDisclaimerFallbackAction   = $FallbackAction
    Mode                                = 'Enforce'
    Comments                            = $RuleComment
}
if ($disclaimer) { $ruleParams.ApplyHtmlDisclaimerText = $disclaimer }
$ruleParams.From = if ($TestSender) { @($TestSender.Trim()) } else { $null }   # $null entfernt die Testbedingung

Write-Info "Termine laut events.json: $count (erzeugt $($data.generated))"
Write-Info "Regel soll danach $(if ($shouldEnable) { 'AKTIV' } else { 'DEAKTIVIERT' }) sein."
Write-Info "Testabsender: $(if ($TestSender) { $TestSender } else { '(keiner – gilt für alle Absender der Organisation)' })"

if ($DryRun) {
    Write-Info "DryRun: keine Verbindung zu Exchange. Geplante Parameter für '$RuleName':"
    foreach ($k in ($ruleParams.Keys | Sort-Object)) {
        if ($k -eq 'ApplyHtmlDisclaimerText') { continue }
        Write-Host ("  -{0} {1}" -f $k, $(if ($null -eq $ruleParams[$k]) { '$null' } else { ($ruleParams[$k] -join ', ') }))
    }
    Write-Host "  -ApplyHtmlDisclaimerText ($($disclaimer.Length) von $MaxDisclaimerLength Zeichen):"
    Write-Host $disclaimer
    return
}

# ---------------------------------------------------------------------------------------------------------------
# 2. Verbinden (app-only, Zertifikat)
# ---------------------------------------------------------------------------------------------------------------
if (-not $AppId -or -not $Organization) { throw 'AppId und Organization sind erforderlich (oder -DryRun verwenden).' }
if ($PSCmdlet.ParameterSetName -eq 'Pfx' -and -not $CertificatePfxBase64) {
    throw 'Zertifikat fehlt: -CertificatePfxBase64 (+ -CertificatePassword) oder -CertificateThumbprint angeben.'
}

$module = Get-Module -ListAvailable -Name ExchangeOnlineManagement | Sort-Object Version -Descending | Select-Object -First 1
if (-not $module) { throw 'Modul ExchangeOnlineManagement fehlt: Install-Module ExchangeOnlineManagement -MinimumVersion 3.0.0 -Scope CurrentUser' }
if ($module.Version -lt [version] '3.0.0') { throw "ExchangeOnlineManagement $($module.Version) ist zu alt, benötigt wird 3.0 oder neuer." }
Import-Module $module -ErrorAction Stop

$connectParams = @{ AppId = $AppId; Organization = $Organization; ShowBanner = $false }
if ($PSCmdlet.ParameterSetName -eq 'Thumbprint') {
    $connectParams.CertificateThumbprint = $CertificateThumbprint
} else {
    try {
        $bytes = [Convert]::FromBase64String(($CertificatePfxBase64 -replace '\s', ''))
    } catch {
        throw 'EXO_CERT_PFX_BASE64 ist kein gültiger Base64-Text.'
    }
    $pw = if ($CertificatePassword -is [System.Security.SecureString]) {
        $CertificatePassword
    } elseif ($CertificatePassword) {
        ConvertTo-SecureString -String ([string] $CertificatePassword) -AsPlainText -Force
    } else { $null }
    try {
        $flags = [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::Exportable
        $connectParams.Certificate = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($bytes, $pw, $flags)
    } catch {
        throw "PFX-Zertifikat konnte nicht geladen werden (Passwort falsch oder Datei beschädigt): $($_.Exception.Message)"
    }
    if (-not $connectParams.Certificate.HasPrivateKey) { throw 'Die PFX-Datei enthält keinen privaten Schlüssel.' }
    if ($connectParams.Certificate.NotAfter -lt (Get-Date)) { throw "Zertifikat ist am $($connectParams.Certificate.NotAfter) abgelaufen – neues erzeugen und in Entra hochladen." }
    if ($connectParams.Certificate.NotAfter -lt (Get-Date).AddDays(30)) { Write-Warning "Zertifikat läuft am $($connectParams.Certificate.NotAfter) ab." }
}

$connected = $false
try {
    try {
        Connect-ExchangeOnline @connectParams -ErrorAction Stop
        $connected = $true
    } catch {
        throw "Anmeldung bei Exchange Online fehlgeschlagen (AppId/Organization/Zertifikat, API-Berechtigung Exchange.ManageAsApp und Rolle Exchange-Administrator prüfen): $($_.Exception.Message)"
    }

    # -----------------------------------------------------------------------------------------------------------
    # 3. Regel anlegen oder aktualisieren (idempotent)
    # -----------------------------------------------------------------------------------------------------------
    $rule = Get-TransportRule -Identity $RuleName -ErrorAction SilentlyContinue

    if (-not $rule) {
        if (-not $disclaimer) {
            Write-Info 'Keine kommenden Termine und noch keine Regel vorhanden – nichts zu tun.'
            return
        }
        $newParams = $ruleParams.Clone()
        if (-not $TestSender) { $newParams.Remove('From') }
        if ($PSCmdlet.ShouldProcess($RuleName, 'New-TransportRule')) {
            New-TransportRule -Name $RuleName @newParams -Enabled $shouldEnable -ErrorAction Stop | Out-Null
            Write-Info "Regel '$RuleName' angelegt."
        }
    } else {
        $setParams = $ruleParams.Clone()
        if (-not $disclaimer) {
            # Ohne Termine den alten Text stehen lassen – die Regel wird ohnehin deaktiviert.
            $setParams.Remove('ApplyHtmlDisclaimerText')
        }
        if ($PSCmdlet.ShouldProcess($RuleName, 'Set-TransportRule')) {
            Set-TransportRule -Identity $rule.Identity @setParams -ErrorAction Stop
            Write-Info "Regel '$RuleName' aktualisiert."
        }
        $isEnabled = [string] $rule.State -eq 'Enabled'
        if ($shouldEnable -and -not $isEnabled -and $PSCmdlet.ShouldProcess($RuleName, 'Enable-TransportRule')) {
            Enable-TransportRule -Identity $rule.Identity -Confirm:$false -ErrorAction Stop
            Write-Info 'Regel aktiviert.'
        } elseif (-not $shouldEnable -and $isEnabled -and $PSCmdlet.ShouldProcess($RuleName, 'Disable-TransportRule')) {
            Disable-TransportRule -Identity $rule.Identity -Confirm:$false -ErrorAction Stop
            Write-Info 'Regel deaktiviert.'
        }
    }

    if (-not $WhatIfPreference) {
        $after = Get-TransportRule -Identity $RuleName -ErrorAction SilentlyContinue
        if ($after) { Write-Info "Stand: $($after.State), Priorität $($after.Priority), Disclaimer $(([string]$after.ApplyHtmlDisclaimerText).Length) Zeichen." }
    }
    Write-Info 'Hinweis: Exchange übernimmt Regeländerungen erst nach einigen Minuten (bis ca. 30 Min.).'
} catch {
    Write-Error -Message "Update-EventRule fehlgeschlagen: $($_.Exception.Message)" -ErrorAction Continue
    exit 1
} finally {
    if ($connected) { Disconnect-ExchangeOnline -Confirm:$false -ErrorAction SilentlyContinue | Out-Null }
}
