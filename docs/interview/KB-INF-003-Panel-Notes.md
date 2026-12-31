# Workstation join groups — panel notes

**Reference:** [Operator runbook](../../docs/kb/workstation-join-groups.md)
**Evidence status:** Procedure documented

## How to explain it

I use role groups and domain-local permission groups, preview the requested change, verify membership and test effective permissions instead of assuming nesting grants access.

## Engineering workflow

1. Read current group state.
2. Preview and apply intended membership only.
3. Verify idempotency and test least-privilege access.

## Evidence available

Group scripts and rollback procedure documented; offline testing noted.

## Limits and next checks

Actual live membership and delegated OU join rights still require verification.
