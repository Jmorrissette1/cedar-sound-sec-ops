# KB-INT-001 | Deploy Win32 applications with Microsoft Intune

## Repeat-lab checklist

**Starting condition:** Use only WS02 or a dedicated disposable Intune pilot; record its device ID, current assignment and app state.

1. If repeating the successful deployment, first remove the Required assignment from this pilot only; save and allow the change to reach the endpoint. Verify the target is no longer receiving the required assignment. Do not remove the whole shared group or enrolment.
2. In elevated PowerShell on the pilot, use the exact MSI uninstall command in section 3. Verify registry entries and executable are absent. Retain the previous MSI event timestamps. If the required assignment is still effective, stop rather than fighting automatic reinstalls.
3. Repeat source validation, local silent install and removal, packaging, app configuration, MSI detection, then Required assignment to the pilot group. Use the existing application object for a delivery-only rehearsal; use a distinct lab-only app name and remove previous conflicting assignments to rehearse creation.
4. Sync and if needed restart the IME service in an elevated session. Check new MSI event 11707 or equivalent success evidence with timestamp after the new assignment, local version and functional test, and Intune device install status. Record any reporting delay.
5. After recording evidence, keep the working app installed or remove the pilot assignment and uninstall if preparing another rehearsal. Do not delete unrelated applications or groups.

**Practice record:** Date/time, machine or snapshot alias, initial state, expected result, actual result, evidence path, issue/fix, final state. Mark deviations or untested gates.

**Category:** Endpoint management / Software deployment
**Owner:** Infrastructure Engineering
**Last validated:** December 30, 2026
**Reference implementation:** Cedar Sound — WS02 — 7-Zip 26.06 (x64)
**Status:** Pilot deployment verified; wider rollout and Intune-driven removal not tested.

## 1. Purpose and prerequisites

Use this procedure to package and deploy third-party or internally developed Windows applications. It applies to applications requiring Win32 distribution through Intune rather than the Microsoft Store.

**Acquire → Validate → Test → Reset pilot baseline → Package → Configure → Assign → Sync → Verify**

- Intune license, app administration permissions, and authorized tenant access.
- Supported Windows endpoint registered or joined to Entra ID and enrolled in Intune.
- A dedicated pilot device or VM and Entra security group.
- Approved installer and unattended installation/uninstallation commands.
- Microsoft Win32 Content Prep Tool from Microsoft's official repository.
- Change approval, rollback plan and vendor trust review as required by policy.

Entra Connect is not required for a cloud-managed, Entra-registered device.

## 2. Acquire and validate the installer

Download the correct version and architecture directly from the vendor. Record the source URL, release, architecture, date and filename. Check the SHA-256 digest against a trusted published reference, when available; inspect the Authenticode signature and scan according to organizational policy.

On the packaging workstation:

```powershell
$LabRoot = Join-Path $HOME 'CedarSound\Intune'
$Source  = Join-Path $LabRoot 'Source\7Zip'
$Msi     = Join-Path $Source '7z2606-x64.msi'

Get-FileHash -LiteralPath $Msi -Algorithm SHA256
Get-AuthenticodeSignature -LiteralPath $Msi |
    Select-Object Status, StatusMessage, SignerCertificate
```

A matching digest establishes a match to the reference, not publisher authenticity or safety. Stop on mismatches or unexpected signatures and investigate. For unsigned installers, obtain any required risk approval before executing. The Cedar Sound MSI matched the reviewed hash reference but was unsigned; the prep tool was Microsoft-signed. The pilot was restricted to one lab VM.

## 3. Rehearse unattended installation and removal

First record the existing software state. Test on an authorized pilot VM, not a production machine. Determine silent installation and uninstallation switches from vendor documentation; EXE installers may require different arguments.

**7-Zip example:** From the directory containing the reviewed MSI, run in elevated PowerShell on the pilot.

```powershell
$Install = Start-Process msiexec.exe -ArgumentList '/i "7z2606-x64.msi" /qn /norestart' -Wait -PassThru
$Install.ExitCode
```

Verify the intended version, launch the application and exercise representative functionality. Review the return code and reboot requirements.

Test removal for this exact MSI product:

```powershell
$Remove = Start-Process msiexec.exe -ArgumentList '/x "{23170F69-40C1-2702-2606-000001000000}" /qn /norestart' -Wait -PassThru
$Remove.ExitCode
```

Obtain the correct product GUID for each package. Do not reuse this example for unrelated software.

### Critical gate: restore a clean pilot baseline

After the local rehearsal, remove the manual installation on the pilot and confirm it is absent. Preserve needed data. Otherwise Intune may detect the existing copy and skip its installer, hiding whether delivery worked.

On WS02, use 64-bit PowerShell:

```powershell
hostname
$Keys = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
Get-ItemProperty -Path $Keys -ErrorAction SilentlyContinue |
    Where-Object DisplayName -like '7-Zip*' |
    Select-Object DisplayName, DisplayVersion, InstallDate
Test-Path (Join-Path $env:ProgramFiles '7-Zip\7z.exe')
```

Expected: no matching machine-wide entries and False for the expected executable. Portable or per-user installations can escape these checks. For an upgrade test, preserve the existing version, document the baseline, and explicitly test the upgrade instead.

## 4. Package the application

Keep the packaging tool and output separate from the source directory. The tool bundles all source-folder contents.

```text
Intune/
  Tools/IntuneWinAppUtil.exe
  Source/7Zip/7z2606-x64.msi
  Output/7Zip/
  Scripts/
  Logs/
  Documentation/
```

On the packaging workstation, review the input folder and run:

```powershell
$LabRoot   = Join-Path $HOME 'CedarSound\Intune'
$Source    = Join-Path $LabRoot 'Source\7Zip'
$Installer = '7z2606-x64.msi'
$Output    = Join-Path $LabRoot 'Output\7Zip'
$Tool      = Join-Path $LabRoot 'Tools\IntuneWinAppUtil.exe'

if (-not (Test-Path (Join-Path $Source $Installer))) {
    throw 'Installer not found.'
}
if (-not (Test-Path $Tool)) { throw 'Prep tool not found.' }
Get-ChildItem -LiteralPath $Source -Force
# Confirm only approved inputs appear before packaging.
& $Tool -c $Source -s $Installer -o $Output
if ($LASTEXITCODE -ne 0) { throw 'Packaging failed.' }
Get-ChildItem -LiteralPath $Output -Filter '*.intunewin' |
    Select-Object Name, Length, LastWriteTime
```

The switches identify the source folder, setup file and output directory. The package is the content; the silent installation command is configured separately in Intune.

Cedar Sound generated 7z2606-x64.intunewin (1,955,593 bytes) on December 30 at 9:37 AM local time.

## 5. Configure the Win32 app in Intune

In the [Intune admin center](https://intune.microsoft.com), select **Apps → All apps → Create → Windows app (Win32)** and upload the .intunewin package.

| Screen | Cedar Sound reference configuration |
|---|---|
| App information | 7-Zip 26.06 x64; publisher Igor Pavlov; version 26.06.00.0 |
| Program — install | `msiexec.exe /i "7z2606-x64.msi" /qn /norestart` |
| Program — uninstall | `msiexec.exe /x "{23170F69-40C1-2702-2606-000001000000}" /qn /norestart` |
| Program — execution | System context; 15-minute timeout; no specific restart action; default return codes |
| Requirements | x64; minimum Windows 11 24H2; 50 MB free space; other fields blank |
| Detection | Manual → MSI → product code above; version check No for this fixed-package pilot |
| Dependencies | None |
| Supersedence | None |
| Assignments | Required → Included → dedicated pilot device group only; ASAP |

Review prefilled commands, return codes, reboot behavior and actual application requirements. The suggested timeout, disk and OS requirements are lab choices, not universal 7-Zip requirements. For vulnerability remediation, consider version-aware detection that accepts the minimum secure version and later acceptable releases. Validate the vulnerability closure separately.

**Requirements:** Can the device run it?
**Detection:** Is the desired application present?
**Assignment:** Should the device receive it?

## 6. Assign the application and synchronize

1. Confirm the Entra security group contains only the intended pilot device. Match the Entra device ID against the Intune device record; names can be duplicated.
2. Add the group under **Required**, not Available for enrolled devices. Verify inclusion, no unintended filters/exclusions, deployment availability and absence of conflicting assignments.
3. Review and create the application. Record the time and scope.
4. Keep the endpoint online. Request Sync in Windows Settings → Accounts → Access work or school → organizational account → Info → Sync. Alternatively use the Intune device overview or Company Portal Settings → Sync.
5. Allow time for policy processing. Win32 application delivery and reporting may lag. If needed, restart the Intune Management Extension on the authorized pilot with elevated PowerShell:

```powershell
hostname
Get-Service -Name IntuneManagementExtension
Restart-Service -Name IntuneManagementExtension
Get-Service -Name IntuneManagementExtension
```

Required means automatic deployment; Available means self-service; Uninstall requests removal. Do not manually reinstall the software to make the portal status look successful.

## 7. Verify installation

Check **Apps → All apps → application → Device install status** for the intended device. Independently check:

- Installed version and product code using the registry inventory from Step 3.
- Windows Installer event 11707 after the deployment and clean baseline.
- Application launch and representative functional test.
- Intune report, including any remaining pending or failed devices.

```powershell
Get-WinEvent -FilterHashtable @{
    LogName      = 'Application'
    ProviderName = 'MsiInstaller'
    StartTime    = (Get-Date).AddDays(-2)
} -ErrorAction SilentlyContinue |
    Where-Object { $_.Message -like '*7-Zip*' } |
    Select-Object TimeCreated, Id, Message
```

A preexisting installation or successful detection does not prove Intune executed an installer. Verify the timeline. For security remediation also perform a post-change vulnerability assessment; installation success alone does not establish vulnerability closure.

## 8. Troubleshooting

| Observation | Investigate |
|---|---|
| No device status | Required intent, exact group membership/device ID, filters, policy check-in |
| IME or log path missing | Verify hostname and target machine first |
| Restart access denied | Use an authorized elevated session; do not bypass permissions |
| Software already present | Confirm installation timestamp and event history; clean pilot or test upgrade |
| Failed or not applicable | Intune error codes, architecture, minimum OS, dependencies and detection |
| Pending / no deployment | IME health, app policy evaluation and delivery logs |

```powershell
$LogRoot = Join-Path $env:ProgramData 'Microsoft\IntuneManagementExtension\Logs'
Get-ChildItem $LogRoot | Select-Object Name, LastWriteTime
Get-Content "$LogRoot\AppWorkload.log" -Tail 60
Select-String -Path "$LogRoot\*.log" -Pattern '7-Zip','7z2606','23170F69' |
    Select-Object -Last 20
```

Use IntuneManagementExtension.log for check-in/policy/reporting and AppActionProcessor.log when present for detection/applicability. Available-only polling does not prove a required assignment has been evaluated. Searches may require the Intune app ID instead of the display name. Collect evidence before changing one variable at a time.

## 9. Actual Cedar Sound case study — 7-Zip on WS02

| Local time | Evidence |
|---|---|
| Dec 29, 7:10 AM | Manual MSI attempt failed; error 1925, insufficient privileges. |
| Dec 29, 7:14 AM | Manual installation succeeded; event 11707. |
| Dec 30, 9:37 AM | .intunewin generated. |
| Dec 30, 9:56 AM | Intune application created; initial assignment was Available, not Required. |
| Dec 30, 10:05:29 AM | Manual installation removed; event 11724. |
| Dec 30, around noon | IME available-app polling showed no apps; portal showed zero device results. Assignment reviewed and corrected to Required; IME restarted from an elevated session. |
| Dec 30, 12:10:30 PM | IME download/install notification; new MSI event 11707. |
| Dec 30, 12:20 PM | Intune portal displayed 1 Installed and zero failures, pending, not installed or not applicable. |

**Lessons learned:** The local rehearsal installation could satisfy detection and mask whether Intune performed an installation. The Available assignment did not demand automatic delivery. After correcting both, a fresh IME check-in initiated installation. During troubleshooting, running commands on the host instead of WS02 and restarting without elevation also caused errors; verify endpoint identity and privileges first.

**Result:** 1/1 pilot device reported Installed, corroborated by a new endpoint installer success event. Manual uninstall was verified. Post-deployment archive functionality, Intune-driven uninstall, broader rollout and vulnerability rescan have not been evidenced.

## 10. Rollout, rollback and handoff

Expand in stages only after reviewing pilot compatibility, installation results and risk with the team. For an Intune removal test, remove conflicting Required assignments, verify scope, assign Uninstall to the same intended group, synchronize and confirm removal. Removing a Required assignment alone does not uninstall an application. Validate rollback before broader rollout.

Retain source and hash/signature evidence, tested commands, package metadata, UI configuration, assignment scope, baseline, sanitized IME and event excerpts, local version and portal report. Avoid publishing raw logs, tenant/device identifiers, secret data and binaries.

## 11. Interview debrief

I download the application from its vendor, validate the source and integrity, and test unattended installation and uninstallation in a pilot environment. I restore a clean baseline, package the approved content with the Win32 Content Prep Tool, then upload it into Intune and configure the commands, requirements, detection rules and Required assignment to a targeted device group. I request a policy sync and verify delivery using Intune reports, local inventory and installer events. In Cedar Sound, I corrected an existing manual installation and an incorrect Available assignment, restarted the Management Extension with elevation and independently verified the new installation on WS02.

## References

- [Microsoft — Prepare Win32 app content](https://learn.microsoft.com/en-us/intune/app-management/deployment/create-win32-package)
- [Microsoft — Add and assign Win32 apps](https://learn.microsoft.com/en-us/intune/app-management/deployment/add-win32)
- [Microsoft — Troubleshoot Win32 apps](https://learn.microsoft.com/en-us/intune/intune-service/apps/apps-win32-troubleshoot)
- [Microsoft — Management Extension](https://learn.microsoft.com/en-us/intune/device-management/tools/management-extension-windows)
- [Microsoft — Win32 Content Prep Tool](https://github.com/microsoft/Microsoft-Win32-Content-Prep-Tool)
- [Microsoft — msiexec command options](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/msiexec)
- [7-Zip download](https://www.7-zip.org/download.html)
