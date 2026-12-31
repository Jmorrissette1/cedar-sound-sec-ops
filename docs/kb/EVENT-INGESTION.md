# Event logs

## Repeat-lab checklist

**Starting condition:** Start with the simulated dashboard and supplied demo files, or a separate authorized lab snapshot. Do not mix simulated and lab data.

1. Export any existing snapshot first; open a fresh browser tab or reset to a known demo snapshot.
2. Import the first file and add the second. Record row count, source count, chronology and deduplication outcome on replay.
3. Search by event ID and outcome; confirm event evidence does not establish an incident by itself.
4. Export and reimport the combined snapshot, compare results, then return to the starting snapshot for another rehearsal.

**Practice record:** Date/time, machine or snapshot alias, initial state, expected result, actual result, evidence path, issue/fix, final state. Mark deviations or untested gates.

Cedar Sound consolidates bounded JSON snapshots locally in browser memory. It has no background service, continuous forwarding or server retention. Treat lab exports as private. They contain device and application names, record identifiers, timestamps and activity. Use simulated records for interviews.

## Demonstrate ingestion

1. Start with the simulated dashboard or import examples/Cedar-Risk-Practice.json.
2. Open Event logs. Select Add event files and choose examples/Cedar-Events-Demo.json. The seven rows cover six sources. Add examples/Cedar-Software-Demo.json for three more software observations.
3. Search 4625, inspect the failure, then reset the filters. Review outcomes identify events needing interpretation. Failure can also mean a noncompliant endpoint or a stopped service. No outcome alone proves compromise.
4. Replay the demo file. Seven duplicates are skipped. Use Export combined snapshot. Reopen with Import snapshot to restore the timeline and base findings.

## Lab collection

Use PowerShell 7.2 or later. Run the script on the machine being observed with permission to read its logs. Save the returned Snapshot path. All output defaults to the current user's CedarSound/Evidence directory. The collector reads local data or uses your existing authenticated Graph session. It does not configure permissions or auditing.

```powershell
.\scripts\Export-CedarEvents.ps1 -Source Demo
.\scripts\Export-CedarEvents.ps1 -Source Windows -Hours 24 -Limit 200
.\scripts\Export-CedarEvents.ps1 -Source DomainController
```

Use Windows on WS02 and DC01. Use DomainController only on the DC. The Windows source reads the local Security log for 4624, 4625, 4740, 4768, 4769, 4771 and 4776. Directory records come from the computer that recorded them. Local auditing and retention affect availability. No hits or denied access stop the collection. DomainController checks six service states only. Check DNS functionality, replication, SYSVOL and backups separately.

For cloud collection, use the Microsoft.Graph.Authentication module and an authorized lab session. Check the tenant before each read. Each Graph pull returns one bounded page. A note identifies possible truncation. The Entra pull uses Hours, the Intune pull uses device last sync timestamps and current reported compliance.

```powershell
Connect-MgGraph -Scopes 'DeviceManagementManagedDevices.Read.All'
Get-MgContext | Select-Object TenantId, Account, Scopes
.\scripts\Export-CedarEvents.ps1 -Source Intune

Connect-MgGraph -Scopes 'AuditLog.Read.All'
Get-MgContext | Select-Object TenantId, Account, Scopes
.\scripts\Export-CedarEvents.ps1 -Source Entra -Hours 24
```

Check the [sign-in API prerequisites](https://learn.microsoft.com/graph/api/signin-list?view=graph-rest-1.0) and [managed device API prerequisites](https://learn.microsoft.com/graph/api/intune-devices-manageddevice-list?view=graph-rest-1.0). Access depends on licensing, role and consent. Entra nonzero codes are marked Review because sign-in interruptions and failures can differ. The collector omits raw log messages, user identities, IP addresses and credentials.

## Preserve the base snapshot

Import snapshot replaces the current view. Save any existing work first. For WS02 start with the full software inventory as the base to enable correlation. Then add Windows, domain controller and Graph exports through Add event files. Appended files supply only timeline events, software observations and collection notes. They do not change the base inventory, vulnerability queue or base timestamp. Use files from one environment at a time. The mode guard separates simulated and lab files but cannot verify tenant identity.

All sources use source, asset, id, at (UTC), outcome and detail. CollectedAt is derived from the source snapshot timestamp when missing. Duplicate identity uses source, asset, ID and UTC observation time. Conflicting content rejects the batch. Software IDs derive from the installation fields. Identical observations at the same timestamp collapse on the timeline. The original base software table remains intact.

Limits are 10 files per batch, 2 MB per file, 8 MB per batch, 5,000 events and 2 MB per combined snapshot. If a batch fails, no part is appended. Export before closing, reloading or replacing a session. Use npm test and run tests/Test-CedarEvents.ps1 for offline checks.
