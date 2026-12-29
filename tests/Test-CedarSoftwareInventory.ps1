#requires -Version 7.2
$ErrorActionPreference = 'Stop'
$directory = Join-Path ([IO.Path]::GetTempPath()) ('cedar-' + [guid]::NewGuid())
$scriptPath = Join-Path $PSScriptRoot '../scripts/Export-CedarSoftwareInventory.ps1'
try {
    $one = & $scriptPath -Demo -OutputDirectory $directory
    $two = & $scriptPath -Demo -OutputDirectory $directory
    if ($one.Snapshot -eq $two.Snapshot) { throw 'Reused a filename.' }
    $snapshot = Get-Content -Raw -LiteralPath $one.Snapshot | ConvertFrom-Json
    if ($snapshot.mode -ne 'simulated' -or $snapshot.software.Count -ne 3) { throw 'Unexpected demo scope.' }
    if ($snapshot.softwareCollection.unnamed -ne 1) { throw 'Blank display name was not counted.' }
    $a,$b,$c = $snapshot.software
    if ($a.publisher -ne 'Igor Pavlov' -or $a.vendor -ne '7-Zip' -or $a.version -ne '24.08.00.0') { throw 'Alias or raw publisher lost.' }
    if ($a.architecture -ne 'x64' -or $b.architecture -ne 'x86' -or $a.installDate -ne '2024-12-01') { throw 'Incorrect metadata.' }
    if ($c.version -ne 'Unknown' -or $c.architecture -ne 'Unknown' -or $null -ne $c.installDate) { throw 'Missing metadata should remain unknown.' }
    if ($snapshot.findings.Count -or $snapshot.inventory.Count) { throw 'Unexpected finding or fleet data.' }
    Write-Output 'PASS simulated collection, metadata, aliases, scope and independent files'
} finally {
    if (Test-Path -LiteralPath $directory) { Remove-Item -LiteralPath $directory -Recurse -Force }
}
