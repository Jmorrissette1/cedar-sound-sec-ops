#requires -Version 7.2
$ErrorActionPreference='Stop'
$dir=Join-Path ([IO.Path]::GetTempPath()) ('cedar-'+[guid]::NewGuid())
$collector=Join-Path $PSScriptRoot '../scripts/Export-CedarEvents.ps1'
# Locally scoped mocks keep these tests offline.
function Get-MgContext { @{TenantId='simulated'} }
function Invoke-MgGraphRequest {
    param($Method,$Uri,$OutputType)
    if ($Method -ne 'GET') { throw 'Expected read only' }
    if ($Uri -like '*signIns*') {
        return @{value=@(@{id='A';createdDateTime='2026-12-01T11:00:00-08:00';appDisplayName='Test';status=@{errorCode=0};userPrincipalName='omit-me'})}
    }
    if ($Uri -like '*managedDevices*') {
        return @{value=@(@{id='B';deviceName='Test';lastSyncDateTime='2026-12-02T00:00:00Z';complianceState='noncompliant'})}
    }
    throw 'Unexpected endpoint'
}
try {
    foreach ($feed in 'Demo','Entra','Intune') {
        $file=& $collector -Source $feed -OutputDirectory $dir
        $raw=Get-Content -Raw -LiteralPath $file.Snapshot
        $s=$raw | ConvertFrom-Json
        if ($raw -match 'omit-me') { throw 'Unexpected raw attribute' }
        if ($feed -eq 'Demo' -and ($s.mode -ne 'simulated' -or $s.events.Count -ne 7)) { throw 'Wrong fixture' }
        if ($feed -eq 'Entra' -and ($raw -notmatch '2026-12-01T19:00:00.000Z' -or $s.events[0].outcome -ne 'Success')) { throw 'Wrong Entra mapping' }
        if ($feed -eq 'Intune' -and $s.events[0].outcome -ne 'Failure') { throw 'Wrong compliance mapping' }
    }
    'PASS demo and mocked Graph responses'
} finally {
    if(Test-Path -LiteralPath $dir){ Remove-Item -LiteralPath $dir -Recurse -Force }
}
