#requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateScript({ Test-Path -LiteralPath $_ -PathType Leaf })]
    [string] $InventoryCsv,
    [Parameter(Mandatory)]
    [string] $OutputPath,
    [ValidateSet('simulated','lab-import')]
    [string] $Mode = 'simulated'
)
# Input columns: name,source,discovered,decommissioned,unsupported,enrolled.
# Input groups must be reconciled and deduplicated first.
# The script deliberately does not collect live telemetry or reuse demo findings.
$Inventory = @(Import-Csv -LiteralPath $InventoryCsv | ForEach-Object {
    $Row = [ordered]@{ name = [string]$_.name; source = [string]$_.source }
    if ([string]::IsNullOrWhiteSpace($Row.name) -or [string]::IsNullOrWhiteSpace($Row.source)) {
        throw 'Every inventory group must have a name and source.'
    }
    foreach ($Field in 'discovered', 'decommissioned', 'unsupported', 'enrolled') {
        [long]$Count = 0
        if (-not [long]::TryParse([string]$_.$Field, [ref]$Count) -or $Count -lt 0 -or $Count -gt 9007199254740991) {
            throw "Invalid $Field count in group $($Row.name)."
        }
        $Row[$Field] = $Count
    }
    if (($Row.decommissioned + $Row.unsupported + $Row.enrolled) -gt $Row.discovered) {
        throw "Enrollment and exclusions exceed discovered assets in $($Row.name)."
    }
    [pscustomobject]$Row
})
$Snapshot = [ordered]@{
    schemaVersion  = 1
    environment    = 'Cedar Sound'
    mode           = $Mode
    asOf           = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
    inventory      = $Inventory
    findings       = @()
    identity       = @()
    infrastructure = @()
}
$Parameters = @{
    LiteralPath = $OutputPath
    Value       = ($Snapshot | ConvertTo-Json -Depth 10)
    Encoding    = 'utf8'
}
Set-Content @Parameters
Write-Information "Snapshot saved to $OutputPath" -InformationAction Continue
