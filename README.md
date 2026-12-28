# Cedar Sound Security Operations

A read-only, fictional enterprise security operations portfolio. The purpose is to demonstrate how an engineer owns a vulnerability management and infrastructure program: establish the baseline, prioritize risk, assign remediation, validate evidence, document operations, and empower the team.

**Version 0.1 is a prototype, not a production security product.** Demo data is simulated. The application does not connect to Microsoft 365, Azure, AD, scanners, or EDR; it does not establish asset-level uniqueness, endorse a particular product, report verified live health, or execute remediation. Identity and infrastructure pages contain illustrative target designs. Imported data is user-supplied and not independently verified.

## Run locally (Windows PowerShell)

Install Node.js 24 LTS or a compatible Node 24 runtime, then open this folder:

```powershell
npm ci
npm test
npm run typecheck
npm run dev
```

Open http://localhost:3000. For a production-mode local build:

```powershell
npm run build
npm start
```

## Portfolio demonstration

Select **Start walkthrough**. It presents six sections and explains the program decisions behind each. Open the vulnerability queue and a finding to demonstrate the distinction between deployment and verified closure. Move the inventory target to explore the effect of coverage objectives.

- Overview: baseline, critical findings, overdue remediation.
- Asset inventory: 1,000 discovered, 150 excluded, 850 eligible, 765 enrolled, 90% coverage. Reaching 99% takes 77 additional enrolled devices.
- Vulnerabilities: sample remediation lifecycle, exposure, due date, ownership and verification.
- Identity: proposed least privilege, Intune, Conditional Access, Win32 application deployment, compromised-account response.
- Infrastructure: proposed resilient directory, backup/restore, DNS/replication and FSMO operations.
- Governance: draft SLAs, ownership, 30/60/90-day roadmap and evidence export.

The walkthrough supports discussion, not a memorized claim that this feature set has been implemented in production.

## Snapshot contract

`data/demo.json` is the sample input. Start with it as a template. Import accepts version 1 only, a UTC timestamp, mutually exclusive aggregate inventory groups, uniquely identified findings, identity entries, and infrastructure entries. Imported JSON is validated in the browser and kept in memory only; it is never sent by this app to a server. Reload restores the sample. User-supplied data is labeled explicitly. Governance allows exporting the currently loaded snapshot.

Coverage uses:

```
Eligible = Discovered - Decommissioned - Unsupported
Coverage = Enrolled / Eligible * 100 (null when Eligible = 0)
Remaining = Eligible - Enrolled
AdditionalToTarget = max(0, ceil(Eligible * Target / 100) - Enrolled)
```

Inventory groups must already be deduplicated upstream. Do not exclude devices just to improve metrics. Unsupported devices still need inventory and compensating controls. Charts derive from recorded detection dates and optional verifiedOn dates. A finding lacking a recorded verification date does not contribute to the historical verification series. Overdue means an unverified finding has a due date earlier than the UTC snapshot day. Exception review does not automatically stop the SLA. The illustrative SLA baseline is a proposal, not industry mandate.

## Architecture

- Next.js 15 / React 19 / TypeScript / Recharts: frontend
- JSON snapshot: initial data boundary, no database or live connector
- `src/model.ts`: pure coverage, overdue, validation and finding-summary functions
- `tests/model.test.ts`: Node tests for model logic and schema validation
- `.github/workflows/ci.yml`: install, test, typecheck, production build
- `scripts/New-CedarSnapshot.ps1`: template for adapting inventory summary CSV data into snapshot JSON; review and test in your own lab before presenting.
- `docs/DEMO.md`: guided panel walkthrough and lab integration roadmap.

## Confidentiality

Do not commit actual tenant identifiers, user identities, real findings, hostnames or credentials to a public repository. Use sanitized export data. The frontend has no authentication; do not expose real enterprise security data via this prototype or a public deployment.

### Optional browser smoke test

The Python Playwright smoke test checks walkthrough navigation, charts, target calculation, filters, detail dialog, snapshot export/import, invalid JSON rejection, restore and mobile viewport overflow. Start the production server, then with Python installed run:

```powershell
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
```

The browser smoke test is optional and separate from the automated Node/CI tests.
