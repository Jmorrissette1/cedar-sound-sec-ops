# Inventory-driven intelligence

Import a complete snapshot with **Import snapshot**. Save existing work before replacing it. The optional software array accepts up to 1,500 installations. Each needs asset, vendor, product, version and source strings. Use Unknown for an unavailable version. The observation time is the snapshot asOf time. Use examples/Cedar-Inventory-Practice.json for an isolated exercise.

Threat intelligence joins explicit CVEs from unverified findings and normalized vendor/product pairs from software records. Matching ignores case and excess spaces. A product match alone requires review. This view also accepts the original 7-Zip collector registration format. A heading, summary, inventory total or free-text note cannot establish a version. Use the original collector file through Import snapshot. Append evidence cannot import the software array.

Each CVE counts once. All relevant includes unresolved records. Known exploited and Ransomware describe the public advisory. Pending review includes potential matches and unassessed installations. The same CVE can appear in several tabs. The 7-Zip rule for CVE-2025-0411 is the only automated range check. Review outside-range CVEs shows exclusions independently. Any open finding keeps its CVE visible until verified, even if a newer registration is found.

The practice snapshot should show one advisory, two distinct installation decisions and one mapping gap. Search by the asset name to locate its advisory. All associated installations stay visible for comparison. The overview queue counts findings only. These matches never create or close a ticket.

An empty view can indicate missing data. KEV is incomplete for general vulnerability assessment. Check aliases, editions, coverage and inventory freshness separately. No publication-date filter is inferred from KEV addition dates.
