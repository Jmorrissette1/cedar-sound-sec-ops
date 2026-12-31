# Cedar Sound repeatable engineering runbooks

Use each article's repeat-lab checklist and detailed commands in order. The KB opens directly to the operator instructions. Separate panel rehearsal notes are maintained in [docs/interview](../interview/README.md). Start with a known pilot or disposable scope. Record fresh evidence for every run; do not count historical evidence as a new pass.

| Rehearsal | Starting target | Evidence |
|---|---|---|
| Intune Win32 deployment | Clean WS02 pilot with no conflicting assignment | MSI success event, functional test, Intune status |
| Intune enrollment & Graph | Existing WS02 for read-only inventory; fresh VM for enrollment | Registration, managed-device record, Graph inventory |
| AD lab rebuild | Isolated disposable forest | DNS, services, client domain and secure channel |
| DC health and backup | Healthy DC, verified existing backup target | Catalog and age logic |
| VM workflow | Fictional inventory and case data | Coverage, Pester and triage results |
| Workstation join groups | Dedicated lab group pair | Before/after membership and rollback |
| DC Locator and time | Isolated lab client | Locator and clock source output |
| Event ingestion | Fresh simulated dashboard snapshot | Import and replay counts, export/reimport |

## Rehearsal record

- Run / date:
- Target and scope:
- Baseline:
- Procedure revision:
- Expected result:
- Actual result:
- Evidence location (sanitized):
- Issue, diagnosis and fix:
- Final state / reset:
- Result: Pass / Fail / Blocked / Not tested

Keep these Markdown files as human-readable procedures. The bundled app/kb-data.json is the offline display/search mirror; update both when revising a runbook. Never embed production identifiers, credentials or logs in the portfolio. The original DC Locator PDF is represented here as extracted text.
