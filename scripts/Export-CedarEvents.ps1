#requires -Version 7.2
<#
.SYNOPSIS
Collect one bounded read-only event snapshot or generate a simulated fixture.
.DESCRIPTION
Windows and DomainController read this computer only. Entra and Intune use
an existing Microsoft Graph PowerShell session. No tokens are written.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Windows','DomainController','Entra','Intune','Demo')]
    [string]$Source,
    [ValidateRange(1,168)][int]$Hours = 24,
    [ValidateRange(1,500)][int]$Limit = 200,
    [string]$OutputDirectory = (Join-Path $HOME 'CedarSound/Evidence')
)
$ErrorActionPreference = 'Stop'
$machine = [Environment]::MachineName
$since = [datetime]::UtcNow.AddHours(-$Hours)
$events = [Collections.Generic.List[object]]::new()
$notes = [Collections.Generic.List[string]]::new()
function Add-CedarEvent {
    param([string]$Feed,[string]$Device,[string]$Key,[object]$When,[string]$Result,[string]$Summary)
    if (!$Device.Trim() -or !$Key.Trim() -or !$When -or !$Summary.Trim()) { throw 'Required event data missing.' }
    $stamp = if ($When -is [datetime]) { $When.ToUniversalTime() } else {
        ([datetimeoffset]::Parse([string]$When,[cultureinfo]::InvariantCulture)).UtcDateTime
    }
    $events.Add([ordered]@{
        source=$Feed; asset=$Device.Trim(); id=$Key.Trim()
        at=$stamp.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
        outcome=$Result; detail=$Summary.Trim()
    })
}
function Add-WindowsRecord {
    param($Record)
    $text = switch ([int]$Record.Id) {
        4624 {'Logon succeeded'}
        4625 {'Logon failed'}
        4740 {'Account locked out'}
        4771 {'Kerberos pre-authentication failed'}
        4776 {'Credential validation'}
        4768 {'Kerberos ticket request'}
        4769 {'Kerberos service ticket request'}
        default { throw 'Unexpected Security event.' }
    }
    $result = if ($Record.Id -eq 4624) { 'Success' }
        elseif ($Record.Id -in 4625,4771) { 'Failure' }
        elseif ($Record.Id -eq 4740) { 'Review' }
        else {
            [xml]$xml = $Record.ToXml()
            $status = $xml.SelectSingleNode("//*[local-name()='Data' and @Name='Status']")
            if ($null -eq $status) { 'Observed' }
            elseif ($status.InnerText -match '^(0x)?0+$') { 'Success' }
            else { 'Failure' }
        }
    $feed = if ($Record.Id -in 4624,4625) { 'Windows' } else { 'Directory' }
    Add-CedarEvent $feed $machine "$($Record.Id)/$($Record.RecordId)" $Record.TimeCreated $result $text
}
function Read-CedarCloud {
    if (!(Get-Command Invoke-MgGraphRequest -ErrorAction SilentlyContinue)) { throw 'Install Microsoft.Graph.Authentication and connect first.' }
    $context = Get-MgContext
    if (!$context.TenantId) { throw 'Use Connect-MgGraph with the appropriate read scope first.' }
    if ($Source -eq 'Entra') {
        $filter = [uri]::EscapeDataString('createdDateTime ge ' + $since.ToString('yyyy-MM-ddTHH:mm:ssZ'))
        $uri = 'https://graph.microsoft.com/v1.0/auditLogs/signIns?$select=id,createdDateTime,appDisplayName,status&$filter=' + $filter + '&$top=' + $Limit
    } else {
        $uri = 'https://graph.microsoft.com/v1.0/deviceManagement/managedDevices?$select=id,deviceName,lastSyncDateTime,complianceState&$top=' + $Limit
    }
    $response = Invoke-MgGraphRequest -Method GET -Uri $uri -OutputType PSObject
    if ($null -eq $response.value) { throw 'Graph response missing value.' }
    foreach ($row in ($response.value | Select-Object -First $Limit)) {
        if ($Source -eq 'Entra') {
            $code = $row.status.errorCode
            $result = if ($null -eq $code) {'Observed'} elseif ($code -eq 0) {'Success'} else {'Review'}
            $app = if ($row.appDisplayName) { $row.appDisplayName } else { 'Unnamed app' }
            Add-CedarEvent 'Entra' $app $row.id $row.createdDateTime $result "Sign-in status code $code"
        } else {
            $result = switch ($row.complianceState) {
                'compliant' {'Success'}
                'noncompliant' {'Failure'}
                default {'Review'}
            }
            $device = if ($row.deviceName) { $row.deviceName } else { 'Unnamed device' }
            Add-CedarEvent 'Intune' $device $row.id $row.lastSyncDateTime $result "Last sync / compliance $($row.complianceState)"
        }
    }
    if ($response.'@odata.nextLink' -or $events.Count -ge $Limit) { $notes.Add('Bounded Graph sample. Additional results may exist.') }
}
switch ($Source) {
    'Demo' {
        $machine='SIM-DC01'
        $t=[datetimeoffset]::Parse('2026-12-29T18:00:00Z').UtcDateTime
        Add-WindowsRecord ([pscustomobject]@{Id=4625;RecordId=101;TimeCreated=$t})
        Add-WindowsRecord ([pscustomobject]@{Id=4624;RecordId=102;TimeCreated=$t.AddMinutes(1)})
        Add-WindowsRecord ([pscustomobject]@{Id=4771;RecordId=103;TimeCreated=$t.AddMinutes(2)})
        Add-CedarEvent 'DC health' $machine 'NTDS' $t.AddMinutes(3) 'Success' 'NTDS service / Running'
        Add-CedarEvent 'Entra' 'Training portal' 'sim-1' $t.AddMinutes(4) 'Review' 'Sign-in status code 50076'
        Add-CedarEvent 'Intune' 'SIM-PC-01' 'sim-2' $t.AddMinutes(5) 'Failure' 'Last sync / compliance noncompliant'
        Add-CedarEvent 'Software' 'SIM-PC-01' 'sim-3' $t.AddMinutes(6) 'Observed' 'Training app 1.0 / simulated inventory'
    }
    'Windows' {
        if (!$IsWindows) { throw 'Use Windows for local Security logs.' }
        $filter = @{LogName='Security';Id=4624,4625,4740,4768,4769,4771,4776;StartTime=$since}
        Get-WinEvent -FilterHashtable $filter -MaxEvents $Limit -ErrorAction Stop | ForEach-Object { Add-WindowsRecord $_ }
        if ($events.Count -ge $Limit) { $notes.Add('Security sample reached the requested limit. Older events may be missing.') }
    }
    'DomainController' {
        if (!$IsWindows) { throw 'Run locally on a Windows domain controller.' }
        foreach ($name in 'NTDS','DNS','Netlogon','KDC','DFSR','ADWS') {
            $service = Get-Service -Name $name -ErrorAction SilentlyContinue
            $state = if ($service) { [string]$service.Status } else { 'Unavailable' }
            $result = if (!$service) { 'Review' } elseif ($state -eq 'Running') { 'Success' } else { 'Failure' }
            Add-CedarEvent 'DC health' $machine $name ([datetime]::UtcNow) $result "$name service / $state"
        }
    }
    default { Read-CedarCloud }
}
if (!$events.Count) { throw 'No records returned. Check source, permissions and collection window.' }
$now=[datetime]::UtcNow
$mode=if ($Source -eq 'Demo') {'simulated'} else {'lab-import'}
$batch=[ordered]@{
    schemaVersion=1; mode=$mode; environment="Cedar Sound | $Source events"
    asOf=$now.ToString('yyyy-MM-ddTHH:mm:ss.fffZ'); inventory=@(); findings=@()
    identity=@(); infrastructure=@(); events=$events.ToArray(); eventNotes=$notes.ToArray()
}
$bytes=[Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $batch -Depth 7))
if ($bytes.Length -gt 2000000) { throw 'File exceeds the dashboard limit. Reduce Limit.' }
$dir=[IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory))
$path=Join-Path $dir.FullName ('Cedar-{0}-{1:yyyyMMdd-HHmmss}-{2}.json' -f $Source,$now,[guid]::NewGuid().ToString('N').Substring(0,8))
$file=[IO.File]::Open($path,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
try { $file.Write($bytes,0,$bytes.Length) } finally { $file.Dispose() }
foreach ($note in $notes) { Write-Warning $note }
[pscustomobject]@{Source=$Source;Mode=$mode;Records=$events.Count;Snapshot=$path}
