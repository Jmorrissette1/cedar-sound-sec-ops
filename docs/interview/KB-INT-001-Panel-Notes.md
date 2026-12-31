# Win32 application deployment — panel notes

**Reference:** [Operator runbook](../../docs/kb/KB-INT-001-Intune-Win32-Application-Deployment.md)
**Evidence status:** Verified pilot

## How to explain it

I validate the installer, test silent install and removal, package it as Win32, configure MSI detection, and assign Required to a pilot device group. I verify the deployment locally and in Intune.

## Engineering workflow

1. Validate vendor origin and integrity; test unattended install and uninstall.
2. Restore a clean pilot baseline; package and configure detection.
3. Assign Required to the pilot group; sync and validate the install.

## Evidence available

WS02 installed 7-Zip on Dec 30 at 12:10:30 PM; MSI event 11707 confirmed success; Intune reported 1 installed, 0 failures.

## Limits and next checks

Earlier manual install masked deployment; Available rather than Required prevented auto-install. Corrected both, restarted IME elevated. Fleet rollout, Intune uninstall and vulnerability rescan remain untested.
