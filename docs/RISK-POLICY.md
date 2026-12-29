# Cedar Sound remediation priority

Draft policy 1.0 · December 29, 2026 · For discussion with infrastructure and business owners

## Demonstrate the decision

Import examples/Cedar-Risk-Practice.json in a demo session. Save existing lab work first. Select Vulnerabilities and open each finding by title. The six findings are fictional. The practice indicators are separate from the KEV catalog and are intentionally unlinked to real CVEs.

| Queue position | Example | Decision |
|---|---|---|
| 1 | CFO-PC | Provisional P0. The exercise assumes a confirmed affected version, sensitive financial data and ransomware use. Installed EDR has no verified prevention evidence. Start investigation and coordinate a safe fix immediately. |
| 2 | DC01 | P1. Internal critical infrastructure, known exploitation, no verified control. Begin monitoring and interim controls immediately. Expedite maintenance. |
| 3 | WEB-01 | P1. Public reachability and sensitive customer data keep urgency high. The tested WAF gives this finding lower precedence within P1. |

For a counterexample, change WEB-01 criticality to Critical and simulated.exploited to true in a copy. The verified rule keeps it at P1. Change validThrough to 2026-12-28 and reimport. It moves to P0. Do not change the real evidence to reproduce this exercise.

## Proposed rules

The first matching rule wins. These thresholds are local proposals. They have not been calibrated against incident history. They estimate response urgency, not a probability of compromise.

| Priority | Proposed remediation target from detection | Trigger |
|---|---|---|
| P0 Emergency | 24 hours | Confirmed applicability, known exploitation, internet-facing and reachable critical asset, no current verified mitigation. A second, provisional trigger covers confirmed ransomware-associated vulnerabilities on high or critical assets with sensitive data and no current verified mitigation. |
| P1 Critical | 72 hours | Remaining known exploitation. Also public exposure with severe impact, sensitive data or unmitigated high severity on an important asset. Also unmitigated high severity on critical assets or important assets with elevated EPSS. |
| P2 High | 7 days | Remaining high severity, important asset, public exposure or elevated EPSS. |
| P3 Moderate | 30 days | Remaining medium severity, CVSS at least 4, or missing required context. |
| P4 Low | 90 days | Remaining low severity with complete decision context. |

Severe means reported Critical or CVSS at least 9. High includes severe, reported High or CVSS at least 7. Important means High or Critical asset impact or Sensitive data. Elevated EPSS starts at 0.50. A low EPSS never cancels a KEV match. Missing scores display as unknown. Public exposure means Internet-facing or Internet facing, unless reachable is explicitly false. The emergency public rule requires reachable to be explicitly true. Missing context marks decisions provisional. The roster uses open findings only. A product match by itself never opens a ticket.

Within a tier, sort first by absence of verified mitigation, then known exploitation, ransomware history, earlier recorded due date, higher severity, higher EPSS, higher CVSS and finding ID. Available scores precede missing scores in those final tie breaks. Verified records appear last in the register and never enter the active queue. Exception review stays active. Recorded deadlines and overdue metrics do not change. Date-only records cannot establish hour-level SLA compliance.

## Evidence contract

Existing version 1 snapshots remain valid. Add the optional risk object to each finding as demonstrated below. Omit fields you cannot substantiate.

```json
{
  "risk": {
    "applicability": "Confirmed",
    "criticality": "Critical",
    "sensitivity": "Sensitive",
    "reachable": true,
    "control": "Verified",
    "evidence": "Change record and test evidence for this vulnerability",
    "validThrough": "2027-01-02",
    "patch": "Available"
  }
}
```

Accepted values include Confirmed or Pending, Critical or High or Standard, Sensitive or Standard, None or Installed or Verified, and Available or Unavailable. A verified control must have a nonempty evidence reference and validThrough on or after the snapshot UTC date. The tool trusts that assertion. Validate the scope and test result before relying on it. Expiry is evaluated against the snapshot date, so refresh stale inventories.

For real findings provide an explicit cve identifier. Known exploitation and ransomware history come from the loaded KEV snapshot. EPSS and CVSS are used only when their respective bundled records are available and have no refresh failure. Check feed dates in Threat intelligence. Historical exploitation does not establish an ongoing attack. The risk.simulated object is restricted to simulated findings without a CVE ID and accepts exploited and ransomware booleans, cvss from 0 to 10 and epss from 0 to 1. Exercise indicators do not count as real catalog mappings.

P0 starts immediate coordination, leadership notification and investigation. If a patch is unavailable, verify compensating controls, monitor and request time-limited risk acceptance from the designated owner when the target cannot be met. The dashboard does not notify anyone, approve an exception, change controls or deploy software.
