# Cedar Sound Security Operations

**Local dashboard · Visibility update (v0.2.0 features)**

Cedar Sound is a training environment for managing an infrastructure and vulnerability program. The app opens on an isolated simulated fleet. Use the Visibility workspace to bring local lab observations together, identify areas with no records and plan the next check. No tenant credentials, cloud resources or server database are required. The dashboard does not contact Entra, Intune, Graph, Azure, Defender, vulnerability scanners or intelligence providers. It cannot enforce controls, approve risks or patch devices.

## Quick start

Run the dashboard with the local commands below and open the URL printed by Next.js. It starts with simulated data. Everything runs in memory. Export JSON before closing, refreshing, or switching datasets. Treat snapshots as private files.

1. **Overview** displays 11 program areas. Choose any bar to inspect its evidence. The count measures areas with records. It is not a security rating.
2. **Visibility → Program areas** shows the operational question, suggested owner, latest evidence time, relevant data sources and the next check. Use the gap filter to show areas with no records.
3. **Data sources** shows which of the 16 source categories have records. A listed source does not imply a live integration. The history shows any action-needed or uncertain entries alongside other supplied observations.
4. **Import snapshot** replaces the base dataset. Use a version 1 JSON snapshot, including the existing two-card 7-Zip collector. The collector supplies a single software observation. The Identity & endpoint page preserves both original records. Empty fleet inputs appear as uncollected.
5. **Start empty lab** is available in simulated mode. In a lab, **Add observation** records one manual observation at a time. Supply actual UTC observation times, short device aliases and sanitized evidence. **Append evidence** combines observation-only lab snapshots or a two-card collector export with the active lab. Exact repeated observations are skipped. Reconciled totals and finding registers must be prepared upstream and imported as a base snapshot. Manual observations never change fleet KPIs.
6. **Export JSON** saves the combined view. Load it again with Import snapshot. **Program governance → Restore demo data** returns to the fictional fleet.

For an optional offline copy, run `node scripts/portable.cjs` after installing the locked dependencies. Open **Cedar-Sound-Dashboard.html** in a modern desktop browser. No lab exports are embedded. See [the evidence contract](docs/VISIBILITY.md) for record definitions and a demo script.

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

Select **Start walkthrough**. It presents seven sections and explains the program decisions behind each. Open the vulnerability queue and a finding to demonstrate the distinction between deployment and verified closure. Move the inventory target to explore the effect of coverage objectives.

- Overview shows the baseline, observed program areas and overdue work.
- Visibility connects each area with sources, observations and unresolved questions.
- Asset inventory: 1,000 discovered, 150 excluded, 850 eligible, 765 enrolled, 90% coverage. Reaching 99% takes 77 additional enrolled devices.
- Vulnerabilities: sample remediation lifecycle, exposure, due date, ownership and verification.
- Identity: proposed least privilege, Intune, Conditional Access, Win32 application deployment, compromised-account response.
- Infrastructure: proposed resilient directory, backup/restore, DNS/replication and FSMO operations.
- Governance: draft SLAs, ownership, 30/60/90-day roadmap and evidence export.

The walkthrough supports discussion, not a memorized claim that this feature set has been implemented in production.

## Snapshot contract

`data/demo.json` is the sample input. Start with it as a template. Import accepts version 1 only, a UTC timestamp, an optional evidence array, mutually exclusive aggregate inventory groups, uniquely identified findings, identity entries, and infrastructure entries. Imported JSON is validated in the browser and kept in memory only; it is never sent by this app to a server. Reload restores the sample. User-supplied data is labeled explicitly. Governance allows exporting the currently loaded snapshot.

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
