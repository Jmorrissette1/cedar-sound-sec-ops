# Domain controller health & backup — panel notes

**Reference:** [Operator runbook](../../docs/kb/KB-INF-002-Domain-Controller-Backup-and-Health.md)
**Evidence status:** Backup verified

## How to explain it

I separate healthy operation from recoverability. I establish baseline services and DNS, run a system-state backup, check its catalog and freshness, then plan a tested restore.

## Engineering workflow

1. Check service, DNS and SYSVOL health.
2. Run system-state backup to designated storage.
3. Validate backup catalog, age thresholds and recovery plan.

## Evidence available

Initial DC01 system-state backup and backup-age threshold exercises succeeded.

## Limits and next checks

Same-host backup is not independent recovery. Scheduling and a real restore test remain open.
