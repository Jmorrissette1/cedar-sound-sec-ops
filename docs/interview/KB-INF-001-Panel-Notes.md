# Active Directory lab build — panel notes

**Reference:** [Operator runbook](../../docs/kb/KB-INF-001-Active-Directory-Lab-Build-and-Validation.md)
**Evidence status:** Core lab verified

## How to explain it

I build the network and AD DS baseline, validate DNS and domain controller services before dependent changes, and document the exact steps so another engineer can reproduce them.

## Engineering workflow

1. Build isolated VM network and configure static addressing.
2. Promote DC01 and validate DNS, SYSVOL and services.
3. Prepare WS01, OU structure and least-privilege groups.

## Evidence available

DC01 promoted in corp.example.test; DNS and locator checks reported successful.

## Limits and next checks

Latest workstation join/secure channel verification, DC02 replication and hybrid identity remain open.
