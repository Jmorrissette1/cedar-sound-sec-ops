## Threat intelligence

Open Cedar-Sound-Dashboard.html in a browser and select **Threat intelligence**. The initial query is 7-Zip. Choose **All entries** to browse CISA KEV or enter a CVE, product or vendor. The public catalog is separate from the simulated fleet and imported lab data. Import and export affect local evidence only.

### Refresh in PowerShell with Node 24

Run these commands in the extracted project directory.

```powershell
npm ci
npm run intel
npm run portable
```

Only the refresh command queries intelligence providers. It downloads [CISA's KEV mirror](https://github.com/cisagov/kev-data) and requests [FIRST EPSS](https://www.first.org/epss/api) and [NVD](https://nvd.nist.gov/developers/vulnerabilities) for CVE-2025-0411. To include another public identifier, run `npm run intel -- CVE-2021-44228` before rebuilding. Queries reveal the requested identifiers to FIRST and NIST. No local device details are sent. Previously requested extra IDs remain cached. Include them again to update their scores. Rebuild Next.js with `npm run build` if serving the production app.

Each connector defines a URL and a parser in src/intel.ts. The shared collector checks HTTP status, applies a timeout and timestamps validated results. scripts/intel.mjs replaces data/intel.json via a temporary file. A failed refresh exits nonzero and preserves previous source values with a failure marker. Check retrieval dates before using cached data. A missing score is unknown. Only NVD-authored CVSS v3.1 scores are displayed. This product uses data from the NVD API but is not endorsed or certified by the NVD.

### Practice with WS02

1. Import a fresh local 7-Zip software snapshot. The dashboard recognizes the existing two-card lab format. Confirm the device, edition, version and date.
2. **Cull** by applicability. The [advisory](https://www.zerodayinitiative.com/advisories/ZDI-25-045/) identifies 24.09 as the fix for CVE-2025-0411. A verified 26.06 installation is outside this specific affected range. Check for older parallel installations. Record the evidence behind the decision.
3. **Rank** applicable findings. KEV indicates exploitation in the wild. EPSS estimates exploitation probability over the next 30 days. CVSS describes severity. Include asset criticality and exposure. Neither a product match nor a high score creates a local finding.
4. Keep Intune delivery evidence and post-deployment verification separate. The dashboard displays a simple 7-Zip range for manual review. It does not evaluate arbitrary NVD configurations, certify a device as safe or write risk decisions into Visibility.
