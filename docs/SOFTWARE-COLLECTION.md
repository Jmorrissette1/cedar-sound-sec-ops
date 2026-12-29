# Collect machine software on Windows

Use PowerShell 7.2 or newer in the Cedar Sound project root. The collector runs locally and reads machine uninstall registrations. It does not launch installed applications, contact Intune or make registry changes. Output goes to a new file under the current user's CedarSound/Evidence directory by default. Keep actual machine inventories private and out of public repositories.

## Rehearsal

```powershell
pwsh -NoProfile -File .\tests\Test-CedarSoftwareInventory.ps1
$Demo = .\scripts\Export-CedarSoftwareInventory.ps1 -Demo
$Demo.Snapshot
```

Run the assignment in PowerShell 7. The demo uses synthetic rows, never reads registry keys and is labeled simulated. Expect three registrations, one skipped unnamed entry, two parallel 7-Zip releases and one unmatched application. The same example is in examples/Cedar-Software-Demo.json.

## Local lab run

```powershell
$Run = .\scripts\Export-CedarSoftwareInventory.ps1
$Run | Format-List
$Run.Snapshot
$Data = Get-Content -LiteralPath $Run.Snapshot -Raw | ConvertFrom-Json
$Data.software | Where-Object product -eq '7-Zip' |
    Format-Table asset, displayName, displayVersion, version, architecture, source
```

Confirm the device and timestamp. A partial run reports unreadable subkeys. Resolve these before claiming complete scope. Missing registry roots, zero named registrations or output above 1,500 records or 2 MB stop export. No existing snapshot is overwritten.

## Dashboard

Save existing lab work before using **Import snapshot**. This replaces the in-memory view. Use **Inspect software** to filter the table, then **Review advisories**. Check the outside-range review when all observed 7-Zip releases meet the boundary. The new collector produces structured software rows. Keep the existing targeted 7-Zip collector for MSI checks and its specific review export.

The snapshot represents registrations at one point in time. The collector reads HKLM uninstall entries in both registry views on 64-bit Windows. It preserves duplicates and may include components, updates or stale entries. Per-user registrations, Store packages and portable installations are outside scope. Architecture comes from explicit display labels only. Reported dates are normalized from valid yyyyMMdd values and can reflect servicing. Neither the registry view nor the OS alone establishes binary architecture.

Raw publisher, display name and registered version remain in the JSON. The only custom alias is a recognized 7-Zip label with an Igor Pavlov or 7-Zip publisher. Conflicting versions become Unknown for review. Other products use their original values and may require alias mapping. An unmatched product is a mapping gap. This observation supplies no enrollment counts, scan results, deployment confirmation or verified remediation.
