#requires -Version 7.2
<#
.SYNOPSIS
Export local machine software registrations as a Cedar Sound version 1 snapshot.
.DESCRIPTION
Reads machine uninstall keys without running registered commands. No network
calls. Use -Demo to exercise the same normalization and export without Windows.
.EXAMPLE
./scripts/Export-CedarSoftwareInventory.ps1 -OutputDirectory "$HOME/CedarSound/Evidence"
#>
[CmdletBinding()]
param(
    [ValidateNotNullOrEmpty()]
    [string]$OutputDirectory = (Join-Path $HOME 'CedarSound/Evidence'),
    [switch]$Demo
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Read-CedarRegistration {
    param([Microsoft.Win32.RegistryView]$View)
    $base = $null
    $root = $null
    try {
        $base = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::LocalMachine, $View)
        $root = $base.OpenSubKey('SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', $false)
        if ($null -eq $root) { throw "Missing uninstall key in $View" }
        foreach ($name in $root.GetSubKeyNames()) {
            $key = $null
            try {
                $key = $root.OpenSubKey($name, $false)
                if ($null -eq $key) { throw 'Key disappeared during collection.' }
                $row = [ordered]@{ View = $View.ToString() }
                foreach ($field in 'DisplayName','DisplayVersion','Publisher','InstallDate') {
                    $row[$field] = ([string]$key.GetValue($field, '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)).Trim()
                }
                [pscustomobject]$row
            } catch {
                $stats.unreadable++
            } finally {
                if ($null -ne $key) { $key.Dispose() }
            }
        }
    } finally {
        if ($null -ne $root) { $root.Dispose() }
        if ($null -ne $base) { $base.Dispose() }
    }
}

function ConvertTo-CedarInstallation {
    param($Row, [string]$Device)
    $display = $Row.DisplayName
    if ([string]::IsNullOrWhiteSpace($display)) { $stats.unnamed++; return }
    $publisher = $Row.Publisher
    $vendor = if ($publisher) { $publisher } else { 'Unknown' }
    $product = $display
    $version = if ($Row.DisplayVersion) { $Row.DisplayVersion } else { 'Unknown' }
    $arch = 'Unknown'
    if ($display -match '\((x64|x86|ARM64|32-bit|64-bit)(?: edition)?\)$') {
        $arch = $Matches[1]
    }
    # Preserve raw registry strings. Only the reviewed product alias changes.
    if ($publisher -in 'Igor Pavlov','7-Zip' -and
        $display -match '^7-Zip (\d{1,2}\.\d{2})(?: \((?:x64|x86|ARM64|32-bit|64-bit)(?: edition)?\))?$') {
        $namedVersion = $Matches[1]
        $vendor = '7-Zip'
        $product = '7-Zip'
        if ($version -notmatch ('^' + [regex]::Escape($namedVersion) + '(?:\.0{1,3}){0,2}$')) {
            $version = 'Unknown'
        }
    }
    $reportedDate = $null
    $parsed = [datetime]::MinValue
    if ([datetime]::TryParseExact($Row.InstallDate, 'yyyyMMdd', [cultureinfo]::InvariantCulture,
        [Globalization.DateTimeStyles]::None, [ref]$parsed)) {
        $reportedDate = $parsed.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)
    }
    [pscustomobject][ordered]@{
        asset = $Device
        vendor = $vendor
        product = $product
        version = $version
        source = "HKLM Uninstall / $($Row.View)"
        displayName = $display
        publisher = $publisher
        displayVersion = $Row.DisplayVersion
        architecture = $arch
        installDate = $reportedDate
    }
}

$stats = [ordered]@{ unreadable = 0; unnamed = 0 }
if ($Demo) {
    $device = 'SIM-PC-01'
    $mode = 'simulated'
    $raw = @(
        [pscustomobject]@{DisplayName='7-Zip 24.08 (x64 edition)';Publisher='Igor Pavlov';DisplayVersion='24.08.00.0';InstallDate='20241201';View='Registry64'}
        [pscustomobject]@{DisplayName='7-Zip 26.06 (x86 edition)';Publisher='Igor Pavlov';DisplayVersion='26.06';InstallDate='';View='Registry32'}
        [pscustomobject]@{DisplayName='Training App';Publisher='Cedar Sound';DisplayVersion='';InstallDate='20260230';View='Registry32'}
        [pscustomobject]@{DisplayName='';Publisher='';DisplayVersion='';InstallDate='';View='Registry64'}
    )
} else {
    if (-not $IsWindows) { throw 'Live collection requires Windows. Use -Demo for simulated data.' }
    $device = [Environment]::MachineName
    $mode = 'lab-import'
    $raw = @(
        if ([Environment]::Is64BitOperatingSystem) { Read-CedarRegistration -View Registry64 }
        Read-CedarRegistration -View Registry32
    )
}
$software = @(foreach ($item in $raw) { ConvertTo-CedarInstallation -Row $item -Device $device })
if (-not $software.Count) { throw 'No named registrations collected. Check registry access.' }
if ($software.Count -gt 1500) { throw 'Dashboard limit of 1,500 registrations exceeded. No partial snapshot written.' }
if ($stats.unreadable) { Write-Warning "$($stats.unreadable) unreadable keys. Inventory is incomplete." }
$now = [datetime]::UtcNow
$snapshot = [ordered]@{
    schemaVersion = 1
    mode = $mode
    environment = "$device | Machine software registrations"
    asOf = $now.ToString('yyyy-MM-ddTHH:mm:ssZ', [cultureinfo]::InvariantCulture)
    inventory = @()
    findings = @()
    identity = @()
    infrastructure = @()
    software = $software
    softwareCollection = [ordered]@{
        scope = 'Machine uninstall registrations'
        unreadable = $stats.unreadable
        unnamed = $stats.unnamed
    }
}
$json = ConvertTo-Json -InputObject $snapshot -Depth 8
$bytes = [Text.Encoding]::UTF8.GetBytes($json)
if ($bytes.Length -gt 2000000) { throw 'Snapshot exceeds the 2 MB import limit. No file written.' }
$directory = [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory))
$filename = '{0}-Software-{1:yyyyMMdd-HHmmss-fff}-{2}.json' -f $device,$now,[guid]::NewGuid().ToString('N').Substring(0,8)
$path = Join-Path $directory.FullName $filename
$stream = [IO.File]::Open($path,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
try { $stream.Write($bytes,0,$bytes.Length) } finally { $stream.Dispose() }
[pscustomobject]@{
    Device = $device
    Mode = $mode
    Registrations = $software.Count
    Unreadable = $stats.unreadable
    Unnamed = $stats.unnamed
    Snapshot = $path
}
