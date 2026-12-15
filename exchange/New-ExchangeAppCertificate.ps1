<#
.SYNOPSIS
    Erzeugt lokal ein selbstsigniertes Zertifikat für die app-only-Anmeldung der GitHub-Action an Exchange Online.

.DESCRIPTION
    Legt im Ordner exchange/zertifikat/ (steht in .gitignore) folgende Dateien an:
      kuhstall-exo.cer         – öffentlicher Teil; in Entra ID bei der App-Registrierung unter
                                 "Zertifikate & Geheimnisse" → "Zertifikate" hochladen.
      kuhstall-exo.pfx         – Zertifikat mit privatem Schlüssel (sicher aufbewahren, nicht weitergeben).
      kuhstall-exo.pfx.base64.txt – dieselbe PFX als Base64-Text → Inhalt als GitHub-Secret EXO_CERT_PFX_BASE64.
      kuhstall-exo.passwort.txt   – zufällig erzeugtes PFX-Passwort → Inhalt als GitHub-Secret EXO_CERT_PASSWORD.
    Auf der Konsole erscheinen nur Dateinamen, Fingerabdruck und Ablaufdatum, keine Geheimnisse.

    Funktioniert mit PowerShell 7 unter Windows, macOS und Linux sowie mit Windows PowerShell 5.1
    (reines .NET, kein Zertifikatspeicher nötig).

    Nach dem Einrichten der Secrets die Dateien .pfx, .base64.txt und .passwort.txt am besten an einen sicheren Ort
    verschieben (z. B. Passwortmanager) und hier löschen.

.PARAMETER OutputDirectory
    Zielordner. Standard: exchange/zertifikat neben diesem Skript.
.PARAMETER Name
    Dateiname ohne Endung und Teil des Antragstellers. Standard: kuhstall-exo
.PARAMETER ValidYears
    Gültigkeit in Jahren (Standard 2). Entra erlaubt selbstsignierte Zertifikate auch länger; kürzer ist sicherer.
.PARAMETER Force
    Vorhandene Dateien überschreiben.
#>
[CmdletBinding()]
param(
    [string] $OutputDirectory,
    [string] $Name = 'kuhstall-exo',
    [ValidateRange(1, 5)] [int] $ValidYears = 2,
    [switch] $Force
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $OutputDirectory) {
    $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
    $OutputDirectory = Join-Path $scriptDir 'zertifikat'
}
$null = New-Item -ItemType Directory -Path $OutputDirectory -Force
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$cerPath = Join-Path $OutputDirectory "$Name.cer"
$pfxPath = Join-Path $OutputDirectory "$Name.pfx"
$b64Path = Join-Path $OutputDirectory "$Name.pfx.base64.txt"
$pwPath = Join-Path $OutputDirectory "$Name.passwort.txt"

foreach ($p in $cerPath, $pfxPath, $b64Path, $pwPath) {
    if ((Test-Path -LiteralPath $p) -and -not $Force) { throw "Datei existiert bereits: $p (mit -Force überschreiben)." }
}

# Zufälliges Passwort (32 Zeichen, URL-sicheres Base64 aus 24 Zufallsbytes)
$rnd = New-Object byte[] 24
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($rnd) } finally { $rng.Dispose() }
$password = [Convert]::ToBase64String($rnd).Replace('+', '-').Replace('/', '_')

$rsa = [System.Security.Cryptography.RSA]::Create(2048)
if ($rsa.KeySize -ne 2048) { $rsa.KeySize = 2048 }   # ältere .NET-Framework-Versionen ignorieren den Parameter
try {
    $subject = [System.Security.Cryptography.X509Certificates.X500DistinguishedName]::new("CN=$Name (KuHstall e.V. Exchange-Automatisierung)")
    $req = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
        $subject, $rsa,
        [System.Security.Cryptography.HashAlgorithmName]::SHA256,
        [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false, $false, 0, $false))
    $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new(
            [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::DigitalSignature, $true))
    $eku = [System.Security.Cryptography.OidCollection]::new()
    $null = $eku.Add([System.Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.2'))   # Clientauthentifizierung
    $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($eku, $false))

    $notBefore = [DateTimeOffset]::UtcNow.AddDays(-1)
    $cert = $req.CreateSelfSigned($notBefore, $notBefore.AddYears($ValidYears))
    try {
        $X509 = [System.Security.Cryptography.X509Certificates.X509ContentType]
        $pfxBytes = $cert.Export($X509::Pfx, $password)
        [System.IO.File]::WriteAllBytes($cerPath, $cert.Export($X509::Cert))
        [System.IO.File]::WriteAllBytes($pfxPath, $pfxBytes)
        [System.IO.File]::WriteAllText($b64Path, [Convert]::ToBase64String($pfxBytes))
        [System.IO.File]::WriteAllText($pwPath, $password)

        Write-Host "Zertifikat erzeugt in $OutputDirectory"
        Write-Host "  Fingerabdruck: $($cert.Thumbprint)"
        Write-Host "  Gültig bis:    $($cert.NotAfter.ToString('dd.MM.yyyy'))"
        Write-Host ''
        Write-Host "1. $Name.cer in Entra ID hochladen (App-Registrierung → Zertifikate & Geheimnisse → Zertifikate)."
        Write-Host "2. Inhalt von $Name.pfx.base64.txt als GitHub-Secret EXO_CERT_PFX_BASE64 speichern."
        Write-Host "3. Inhalt von $Name.passwort.txt als GitHub-Secret EXO_CERT_PASSWORD speichern."
        Write-Host '4. Danach .pfx, .base64.txt und .passwort.txt sicher verwahren und hier löschen.'
    } finally { $cert.Dispose() }
} finally {
    $rsa.Dispose()
    $password = $null
}
