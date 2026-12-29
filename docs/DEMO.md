# Interview walkthrough (10 minutes)

Open the app with the sample dataset. State that the figures are fictional and the controls shown as designs are proposed. Explain the separate lab artifacts you actually validated; do not present synthetic figures as measurements.

1. Overview and Visibility (1 minute). Explain the baseline, open one missing source and identify its next check. Use the separate software snapshot when showing lab evidence.
2. Inventory (2 minutes): denominator, reconciliation, 90% coverage, 77 needed for 99%, legitimate exceptions and unmanaged-device follow-up. Mention PowerShell collection processing and model tests.
3. Remediation (2 minutes): critical example, due-date risk and action plan, business criticality and exposure, change control, verification before closure. Exception review is not approval.
4. Identity (2 minutes): least-privilege delegation, Conditional Access versus compliance, Win32 packaging, compromised account handling. Demonstrate actual Intune screenshots or lab exports only if you have them.
5. Infrastructure (2 minutes): DNS and AD health, replication, FSMO roles, backup is different from replication, restore tests and cloud migration options. A DC in Azure is not Entra ID.
6. Governance (1 minute): 30/60/90-day roadmap, roles, SLAs, exception reviews, teaching the junior engineer. Ask how decision-making authority and change processes work at the organization.

## Next engineering milestones

- Reuse the actual Measure-EnrollmentCoverage.ps1 and Pester tests in cedar-sound-vulnerability-management. Reconcile asset-level collection identifiers, not just group totals.
- Validate and export lab data from the existing AD health script and attach test output. Mark DC02 as implemented only after evidence confirms it.
- Complete and validate a Win32 installer pilot; capture detection rule and install evidence.
- Compare patch and vulnerability remediation SLA policies after business stakeholder input.
- Add a read-only real lab snapshot collector without embedding credentials. Preserve source, timestamp and evidence references for every metric.
- Optional next phase: database, authenticated roles, audit log, source-specific collectors and production operational controls.

## Interview questions not fully demonstrated by this prototype

Copilot administrative configuration, the exact Azure IaC deployment workflow, MDR/XDR and cloud file storage product evaluation require additional study and verified demonstrations. Describe requirements and evaluation criteria rather than asserting one vendor is universally best.
