# Cedar Sound visibility guide

## A two-minute demonstration

Start on the simulated dashboard. Open **Visibility → Configuration compliance**. An example device is compliant, yet the per-setting encryption result is missing. Select **Microsoft Intune** to see the source history. Open the gaps filter and discuss what an absent source prevents you from claiming.

Import the version 1 JSON created by the Windows software collector. Go to **Software inventory** and then **Identity & endpoint**. A device summary and an MSI detail record describe the same local check. Seeing an installation does not establish how it arrived. A software-only snapshot cannot establish fleet health.

In the lab, open **Configuration compliance → Add observation**. Select Microsoft Intune and record the observed device alias, actual UTC time, specific policy and its setting result. Use Unconfirmed if the evidence is incomplete. Review the Intune source, then export the combined snapshot. Reopen it to confirm the records persist in the file.

## What counts as evidence?

The source list maps potential evidence to a question. Selecting a source shows only records actually supplied under it. A record can be incomplete or call for action. The gap filter tests for no observations. The timestamp shows when the latest evidence was recorded, without making a freshness guarantee. Observations remain in history until the base file is replaced. No evidence is silently expired or closed. A record marked Verified is an assertion by the snapshot author.

Legacy inventory groups produce asset-register records. Findings produce summaries from the finding register. These do not prove a connection to the underlying service. Legacy records inherit the base snapshot timestamp. Planned infrastructure rows are excluded. A recognized 7-Zip collector pair is displayed as one PowerShell observation. Generic identity notes remain on Identity & endpoint and are not promoted to control evidence. A timestamp belongs to the base snapshot or to an individual observation, so newer observations do not change historical SLA calculations.

## Version 1 evidence extension

A full snapshot may include an optional array called `evidence`. For an observation-only lab file, start with the following example, replace the example values with actual lab observations and keep the other arrays empty.

```json
{
  "schemaVersion": 1,
  "mode": "lab-import",
  "environment": "Example lab",
  "asOf": "2026-12-29T18:00:00Z",
  "inventory": [],
  "findings": [],
  "identity": [],
  "infrastructure": [],
  "evidence": [{
    "area": "compliance",
    "source": "intune",
    "subject": "Example device | disk encryption",
    "status": "Unconfirmed",
    "detail": "Example only. The per-setting result has not been supplied.",
    "observedAt": "2026-12-29T17:45:00Z"
  }]
}
```

| Field | Allowed values |
| --- | --- |
| area | discovery, inventory, compliance, software, assessment, risk, remediation, verification, reporting, governance, resilience |
| source | ad, entra, graph, intune, azure, powershell, scanner, defender, updates, cvss, epss, kev, register, queue, review, infrastructure |
| status | Observed, Action needed, Verified, Unconfirmed |
| subject and detail | Nonblank text up to 160 and 3,000 characters respectively |
| observedAt | UTC with seconds, optional milliseconds and a final Z |

The file limit is 2 MB. The evidence array can hold up to 1,500 records. Export before refreshing. Keep real identifiers and organization data out of the shareable project. Matching the same six fields including timestamp deduplicates an observation. It does not reconcile device identities across systems. For fleet deployment, reconcile stable identifiers upstream and define stale data thresholds, trusted collection, access control and retention policies.
