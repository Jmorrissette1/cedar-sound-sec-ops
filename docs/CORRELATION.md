# 7-Zip applicability review

In Threat intelligence, choose 7-Zip. Try example versions demonstrates the comparison without changing inventory. To assess a device, use Import snapshot with the original JSON from Export-Cedar7ZipEvidence.ps1. Save existing lab work before replacing the snapshot. A summarized append omits registration details, so it requires review.

## Decision rule

The reviewed [CVE-2025-0411 advisory](https://www.zerodayinitiative.com/advisories/ZDI-25-045/) identifies 24.09 as the fix. The rule requires a matching NVD record and exclusive upper bound. It applies only to stable 7-Zip releases in the Windows collector format. Compare major and minor numbers, allowing zero-padded MSI suffixes. The heading names the target and supplies the device label. Each registration supplies its own product and version.

| Outcome | Action |
|---|---|
| Potentially affected | At least one consistent registration is older than 24.09. Check that installation, confirm applicability and assign remediation if warranted. |
| Outside range | All supported registrations meet the boundary, the count matches and the standard executable is present. Cull only this CVE for the observed registrations at collection time. |
| Review required | Resolve absent, conflicting or unsupported evidence or a changed source before excluding anything. |

Check the observation and feed dates. No automatic expiration is imposed. The collector records executable presence, not its file version. Check parallel, user-local and portable copies separately. A reconstructed record is rehearsal evidence only. Registry evidence alone cannot verify Intune delivery or remediation. Confirm the device label and use a fresh observation before an operational decision.

Export review saves a local JSON decision record with the device label, observation time, validated versions, rule, NVD metadata, provenance if supplied and reasoning. Retain the original snapshot alongside it. This output is separate from dashboard imports. The review never creates, closes or reprioritizes findings.

Run `npm test`, `npm run typecheck` and `node scripts/portable.cjs` after applying the patch. Open Cedar-Sound-Dashboard.html or use `npm run dev`.
