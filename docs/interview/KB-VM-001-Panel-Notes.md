# Vulnerability management workflow — panel notes

**Reference:** [Operator runbook](../../docs/kb/KB-VM-001-Vulnerability-Management-Workflow.md)
**Evidence status:** Design + tested math

## How to explain it

I reconcile assets, establish coverage, prioritize findings by exposure and business impact, assign owners and SLAs, then validate closure. Exceptions require compensating controls and explicit review.

## Engineering workflow

1. Reconcile discovery sources and document eligible scope.
2. Rank risk and assign remediation owner and SLA.
3. Verify fixes by rescan, report coverage and exceptions.

## Evidence available

Coverage calculation and Pester exercise were tested; governance and triage were practiced with fictional cases.

## Limits and next checks

No verified live vulnerability closure or fleet scan; distinguish practice metrics from actual lab data.
