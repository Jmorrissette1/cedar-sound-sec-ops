# Intune enrollment & Graph inventory — panel notes

**Reference:** [Operator runbook](../../docs/kb/KB-M365-001-Intune-Enrollment-and-Graph-Inventory.md)
**Evidence status:** Verified pilot

## How to explain it

I verify enrollment in both the device and tenant, then query inventory read-only through Graph. I distinguish MDM enrollment from Entra join and do not assume enrollment equals fleet coverage.

## Engineering workflow

1. Verify device registration and enrollment.
2. Use least-privilege Graph read permissions.
3. Reconcile device identity and assignment group.

## Evidence available

One personal-owned, MDM-managed WS02 device appeared in Graph; compliance state was reported compliant.

## Limits and next checks

Conditional Access enforcement and standard-user service access have not been tested.
