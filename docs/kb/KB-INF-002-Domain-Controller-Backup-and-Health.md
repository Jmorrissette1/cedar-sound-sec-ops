# KB-INF-002 | Domain controller health and system state backup

## Repeat-lab checklist

**Starting condition:** Use existing healthy DC01 and verified backup volume E: only, or an isolated disposable lab DC. Check disk identity and remaining space first.

1. Run health and catalog prechecks. Skip disk initialization and feature installation when already configured.
2. Execute a new authorized system-state backup, check exit code, exact catalog version and recoverable items. Compare its timestamp against the rehearsal start and age threshold.
3. Repeat the 23/24/27 hour decision checks; record outcomes. Do not modify system time to simulate age.
4. Preserve backup sets; manage retention only through an approved process. A restore is a separate isolated exercise, not a reset step.

**Practice record:** Date/time, machine or snapshot alias, initial state, expected result, actual result, evidence path, issue/fix, final state. Mark deviations or untested gates.

**Reviewed:** 2026-12-30 | **Reference:** DC01, Windows Server 2022 | **Status:** Initial backup succeeded; restoration, scheduling and independent copy remain open.

## 1. Establish health and scope
On DC01 in an authorized administrative session, record hostname, OS, date, AD DS/DNS health, SYSVOL/NETLOGON and recent logs. Use the existing Test-DomainControllerHealth.ps1 at its reviewed repository location. Retain its revision and dated output. Do not infer recoverability from a healthy DC.

```powershell
hostname
Get-Date
Get-Service NTDS,DNS,Netlogon,KDC,DFSR,ADWS
Get-SmbShare -Name SYSVOL,NETLOGON
dcdiag.exe /test:Advertising /test:Services /test:SysVolCheck
Get-WindowsFeature Windows-Server-Backup
Get-Disk | Select-Object Number, PartitionStyle, OperationalStatus, Size
Get-Volume | Select-Object DriveLetter, FileSystem, FileSystemLabel, SizeRemaining
```

## 2. Prepare backup storage
Cedar Sound added a 100 GiB virtual disk to DC01; Disk 1 was initialized GPT and its basic partition formatted NTFS as E: (DC01-Backup). Review the existing mapping before any write. On a new guest only, add a dedicated empty disk; verify disk number, health, size, unique ID and RAW state, then initialize, partition and format only the explicitly confirmed empty disk via approved procedure. Do not rerun disk initialization or formatting on current DC01. Do not rely on Format-Volume -WhatIf on Server 2022 as a safe preview (documented exception).

```powershell
Get-Disk -Number 1
Get-Partition -DiskNumber 1
Get-Volume -DriveLetter E
```

A second virtual disk on the same host is not an independent backup. A host failure could affect both.

## 3. Install backup feature and run authorized backup
If feature is unavailable, install from the elevated server console:

```powershell
Install-WindowsFeature Windows-Server-Backup -IncludeManagementTools
Get-WindowsFeature Windows-Server-Backup
```

Confirm target and sufficient free space. Run only on the authorized DC, during an approved window. Verify the command result and catalog, even if the job appears successful.

```powershell
wbadmin.exe start systemstatebackup -backupTarget:E:
$ExitCode = $LASTEXITCODE
$ExitCode
wbadmin.exe get versions -backupTarget:E:
```

Observed initial catalog: version 12/17/2026-01:04 (corresponds to Dec 16 5:04 PM Pacific), includes System State; command exit 0. This is evidence of a backup, not a completed restore.

## 4. Inspect the catalog and check freshness
Elevated Windows PowerShell on DC01:

```powershell
$Target = New-WBBackupTarget -VolumePath 'E:' -ErrorAction Stop
$Sets = @(Get-WBBackupSet -BackupTarget $Target -ErrorAction Stop)
$Sets | Select-Object BackupTime, VersionId, RecoverableItems
Get-WBPolicy
Get-Volume -DriveLetter E | Select-Object FileSystemLabel, SizeRemaining
```

Inspect recoverable items to identify the latest System State backup; do not treat an unrelated backup as qualifying. If none exists, escalate as a recovery gap. Use a consistent timestamp basis.

### Tested logic: 24-hour maximum age

```powershell
$MaxBackupAge = 24
foreach ($Hours in 23,24,27) {
    $TestAge = New-TimeSpan -Hours $Hours
    if ($TestAge.TotalHours -ge $MaxBackupAge) {
        "Testing $Hours hours: Backup Required"
    } else {
        "Testing $Hours hours: Backup Healthy"
    }
}
```

Observed test decisions: 23 healthy; 24 required; 27 required. This is decision logic only; it does not execute a backup. An operational version must handle missing/future timestamps, catalog access errors, capacity, failed backup execution and alerting; retain fresh tests before automation.

## 5. Recovery validation and escalation
- Document recovery objectives (RPO, RTO), credentials and validated recovery method.
- Maintain an independent, protected copy; examine backup retention and job status.
- Design an isolated restoration exercise with approved DSRM access and recovery sequence. Follow a supported AD recovery procedure. Do not restore into the running production forest to test.
- Validate directory, DNS, logon, SYSVOL/NETLOGON and business service behavior after restore; record elapsed time and data recovery point.
- Escalate failed or missing backups, out-of-policy age, storage exposure, and untested restoration as resilience/control findings. They are not automatically CVEs.

**Observed vs planned:** Initial system state backup and threshold exercises verified. No schedule or successful independent restore has been established. Source: Cedar-Sound-Build.md.

**Interview debrief:** I independently verify backup success in the catalog and monitor freshness; I do not confuse successful backup with recoverability. I would test an isolated restore and maintain storage independent of the host.
