# Cedar Sound | Deploy 7-Zip to one Windows VM with Intune

**Runbook 03 · Microsoft 365 engineering · In progress**  
**Target** WS02 only · **Package** Windows app (Win32) · **Proposed source** vendor x64 MSI  
**Resume at Step 1.** Confirm the device name, architecture and shell bitness, then verify pilot membership. No package, assignment, installation or removal has been verified yet.

> **Decision to explain:** Can I deploy a machine-wide app to this VM without changing its Windows sign-in? WS02 is registered with Entra and enrolled in Intune. Microsoft supports registered devices for this workflow and directs us to use System install behavior. Keep the current identity configuration for this pilot. Revisit the separate Entra join objective if Casey needs to sign in to Windows.

## What the lab has established

| Evidence | Observed | What I can defend |
| --- | --- | --- |
| Physical host | PowerShell 7.7.1, Graph Authentication and DeviceManagement 2.42.0 | I can query inventory from the host. The delegated read scope does not grant app deployment privileges. |
| Host workspace | Tools, Source, Output, Scripts, Logs, Documentation, and 7Zip subfolders in Source and Output | The packaging layout exists. The listing showed no installer or prep tool. |
| WS02 | Windows 11 Enterprise Evaluation, EnterpriseEval. Graph reported OS version 10.0.26300.10251. | The edition check passed. Architecture and exact build support are separate checks. |
| Local identity | AzureAdJoined NO, DomainJoined NO, WorkplaceJoined YES | A work account is registered in the current profile. Windows still uses local sign-in. |
| Graph inventory | The visible count went from 0 to 1. WS02 reports mdm, personal, compliant and a successful sync. | I can show a managed endpoint. A count of one cannot establish organization-wide enrollment coverage. |
| Assurance gap | No custom compliance policy result was supplied. | I would check which policies were evaluated before saying a security baseline passed. |

### Reproduce the baseline if needed

On WS02, in the same local user profile, run the following in a normal PowerShell window.

```powershell
dsregcmd.exe /status | Select-String 'AzureAdJoined','DomainJoined','WorkplaceJoined'
```

On the physical host, use PowerShell 7 in the signed-in Cedar Sound Graph session. If the session ended, reconnect to the lab account with the same process-scoped read permission. Check the account privately before the query.

```powershell
if (-not (Get-MgContext)) {
    $Auth = @{
        Scopes       = 'DeviceManagementManagedDevices.Read.All'
        ContextScope = 'Process'
        ErrorAction  = 'Stop'
    }
    Connect-MgGraph @Auth
}
Get-MgContext | Select-Object -Property @('Account', 'AuthType', 'ContextScope')
```

```powershell
$Query = @{ All = $true; ErrorAction = 'Stop' }
$Devices = @(Get-MgDeviceManagementManagedDevice @Query)
$Pilot = @($Devices | Where-Object DeviceName -eq 'WS02')
$Pilot | Select-Object -Property @('DeviceName', 'ManagementAgent', 'ManagedDeviceOwnerType', 'ComplianceState', 'EnrolledDateTime', 'LastSyncDateTime')
if ($Pilot.Count -ne 1) { throw 'Check tenant, scope and duplicate device names before targeting.' }
```

Record the timestamp with its time zone if known. Keep raw identifiers and account details private. A recent MDM check-in alone cannot prove app delivery.

## 1 · Scope the pilot and capture the before state

**Why capture the before state?** Intune can detect an existing installation before it runs the installer. A baseline helps distinguish a new deployment from software that was already present.

| Pre-install check reported for WS02 | Result | Interpretation |
| --- | --- | --- |
| `Test-Path` for `7-Zip\7z.exe` under `$env:ProgramFiles` | `False` | The executable was absent at the path tested. |
| Machine uninstall entries matching `7-Zip*` under the standard and WOW6432Node paths | `0` | The query returned no matching entries. Per-user and portable copies are outside this check. |

**Next check** — Confirm the original shell and device in the same window. If the shell was 32-bit or the original window was closed, repeat the full baseline below in 64-bit PowerShell so the file and registry views are unambiguous.

```powershell
$Computer = Get-CimInstance -ClassName Win32_ComputerSystem
[pscustomobject]@{
    Device     = $Computer.Name
    SystemType = $Computer.SystemType
    Shell64Bit = [Environment]::Is64BitProcess
}
```

**WS02 · 64-bit PowerShell.** This block only reads local state. Run it before installing anything.

```powershell
$Computer = Get-CimInstance -ClassName Win32_ComputerSystem
$SevenZip = Join-Path $env:ProgramFiles '7-Zip\7z.exe'
$UninstallKeys = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
$Installed = @(Get-ItemProperty -Path $UninstallKeys -ErrorAction SilentlyContinue |
    Where-Object DisplayName -like '7-Zip*')
[pscustomobject]@{
    Device          = $env:COMPUTERNAME
    SystemType      = $Computer.SystemType
    Shell64Bit      = [Environment]::Is64BitProcess
    SevenZipFile    = (Test-Path -LiteralPath $SevenZip)
    SevenZipEntries = $Installed.Count
}
$Installed | Select-Object -Property @('DisplayName', 'DisplayVersion')
```

**Pass condition** — WS02, x64-based PC, 64-bit shell, no file at the expected path and zero matching machine-wide entries. This is a check for common installations. Portable copies and other paths can escape it. If 7-Zip already exists, preserve it and document its version. Use a clean target or plan an upgrade test. An ARM64 machine needs a different package.

**Portal · before any assignment.** Confirm the lab tenant, pilot license, app administration rights and current device check-in. Verify the saved user enrollment scope includes the intended pilot group. Confirm supported Windows build and enrollment prerequisites. In Entra, create or verify an assigned Security group named `CS-Intune-App-Pilot-Devices`. Add only the WS02 device object. Compare the Entra device ID with its Intune record privately. Stop if the identity is ambiguous. Check one device, zero users and no nested groups.

**Scope decision · WS02 only**

- **Enrollment** — Keep the user group for determining who can auto-enroll.
- **Assignment** — Plan a Required assignment to the device group. Targeting Casey could bring other eligible managed devices into scope. Signing in alone does not trigger installation on every computer.
- **Execution** — Choose System for this Entra-registered VM. The installer runs in the machine context and our machine-wide installation affects all users of WS02. Review BYOD policy and consent before any comparable rollout to personal devices.

**How I would explain the decision** — “I wanted the first deployment to affect one VM. I chose a device group so I could verify exactly which machine was in scope, test installation and removal, and decide whether to expand the rollout.”

## 2 · Source and inspect the installer

**Physical host · keep this PowerShell 7 window open.** Choose the official [7-Zip Windows x64 MSI](https://www.7-zip.org/download.html) for repeatable product-code detection. Download [Microsoft Win32 Content Prep Tool](https://github.com/microsoft/Microsoft-Win32-Content-Prep-Tool) from Microsoft's repository. Save the files without running them.

| Folder under `$HOME\CedarSound\Intune` | Contents and purpose |
| --- | --- |
| `Tools` | IntuneWinAppUtil.exe stays outside the package. |
| `Source\7Zip` | Only the selected MSI. The prep tool bundles everything under this path. |
| `Output\7Zip` | Generated .intunewin only. Keep it separate from the input. |
| `Scripts`, `Logs`, `Documentation` | Reusable commands, private diagnostics and reviewed notes respectively. |

```powershell
$LabRoot = Join-Path $HOME 'CedarSound\Intune'
$Source = Join-Path $LabRoot 'Source\7Zip'
$Output = Join-Path $LabRoot 'Output\7Zip'
$Tool = Join-Path $LabRoot 'Tools\IntuneWinAppUtil.exe'
$Items = @(Get-ChildItem -LiteralPath $Source -Force -ErrorAction Stop)
if ($Items.Count -ne 1 -or $Items[0].PSIsContainer -or $Items[0].Extension -ne '.msi') {
    throw 'Expected exactly one MSI in Source\7Zip. Review the folder.'
}
$Msi = $Items[0]
foreach ($Path in @($Tool, $Msi.FullName)) {
    $File = Get-Item -LiteralPath $Path -ErrorAction Stop
    $Signature = Get-AuthenticodeSignature -LiteralPath $Path
    [pscustomobject]@{
        File = $File.Name
        SHA256 = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
        Signature = $Signature.Status
        Signer = $Signature.SignerCertificate.Subject
    }
}
```

**Review gate** — Record source URL, filename, release, architecture, signature and hash for each input. Verify the expected publisher and compare with an independently trusted digest if available. A locally computed hash identifies the file and helps detect changes. It cannot establish publisher identity on its own. Pause for review if trust is unclear, the signature is unexpected or a digest differs. Keep endpoint safeguards enabled.

## 3 · Rehearse installation and removal

**Disposable test VM only.** Use a clean, separate test VM if available. If using WS02, complete the removal and baseline recheck before assigning the app. A local test cannot demonstrate Intune delivery.

1. Copy only the reviewed MSI to the test VM. Compare its SHA-256 with the host copy. Use an elevated 64-bit PowerShell window in the folder that contains the single MSI.
2. Run the following only after confirming the baseline is clear and the file is trusted. These commands install software.

```powershell
$Inputs = @(Get-ChildItem -File -Filter '*.msi')
if ($Inputs.Count -ne 1) { throw 'Select the folder with only the reviewed MSI.' }
$Setup = $Inputs[0].FullName
$Log = Join-Path $env:TEMP 'Cedar-7Zip-install.log'
$Install = @{
    FilePath = 'msiexec.exe'
    ArgumentList = ('/i "{0}" /qn /norestart /L*v "{1}"' -f $Setup, $Log)
    Wait = $true
    PassThru = $true
}
$Result = Start-Process @Install
$Result.ExitCode
```

3. A zero exit code indicates installer success. For 3010, record a restart requirement and complete a controlled reboot before verification. Investigate other unexpected codes using the log. Confirm that 7-Zip File Manager opens and that the expected product and version appear below.

```powershell
$Key = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
Get-ItemProperty -Path $Key -ErrorAction SilentlyContinue |
    Where-Object DisplayName -like '7-Zip*' |
    Select-Object -Property @('DisplayName', 'DisplayVersion', 'PSChildName', 'WindowsInstaller')
```

4. Record the exact product code from the MSI entry (a GUID in braces), product version and uninstall result. Close 7-Zip. Remove only this test installation by referencing the same reviewed MSI. After a reboot, restore `$Setup` to its exact full path first.

```powershell
$Remove = @{
    FilePath = 'msiexec.exe'
    ArgumentList = ('/x "{0}" /qn /norestart' -f $Setup)
    Wait = $true
    PassThru = $true
}
(Start-Process @Remove).ExitCode
```

5. Repeat Step 1 in a fresh shell. Verify absence before you continue. If a copy remains, stop and investigate.

## 4 · Package the reviewed source

**Physical host · same session as Step 2.** Recheck folder contents and hashes if anything changed. Run Step 2 again if you closed the window. Review a previous build before choosing a fresh output folder.

```powershell
if (-not (Test-Path -LiteralPath $Output -PathType Container)) { throw 'Check output folder.' }
if (Get-ChildItem -LiteralPath $Output -Force -ErrorAction Stop) { throw 'Use an empty output folder.' }
& $Tool -c $Source -s $Msi.FullName -o $Output
if ($LASTEXITCODE -ne 0) { throw 'Check Content Prep Tool output.' }
$Packages = @(Get-ChildItem -LiteralPath $Output -File -Filter '*.intunewin')
if ($Packages.Count -ne 1 -or $Packages[0].Length -eq 0) { throw 'Check generated package.' }
$Packages[0] | Select-Object -Property @('Name', 'Length', 'LastWriteTime')
Get-FileHash -LiteralPath $Packages[0].FullName -Algorithm SHA256
```

**Explain it:** `-c` supplies the content folder, `-s` identifies the setup file, and `-o` specifies where the tool writes the package. The package wraps the MSI for Intune. Packaging does not install the application on WS02.

## 5 · Define the Win32 app

**Portal · Cedar Sound only.** In [Intune](https://intune.microsoft.com/), choose **Apps → All apps → Create → Windows → Windows app (Win32)**. Upload the .intunewin. Use the actual filename and product code below. Replace all placeholders and compare prefilled values with your tested installer before saving.

| Setting | Proposed value | Why |
| --- | --- | --- |
| Name and publisher | 7-Zip x64 with the reviewed version and publisher | Makes the specific release identifiable. |
| Install command | `msiexec.exe /i "<actual-filename>.msi" /qn /norestart` | Silent machine installation using the packaged MSI filename. |
| Uninstall command | `msiexec.exe /x "{ACTUAL-PRODUCT-CODE}" /qn /norestart` | Targets the reviewed product without needing the original host path. Validate this exact command during the removal pilot. |
| Install behavior | **System** | Microsoft specifies System for Entra-registered enrollment. |
| Restart and return codes | Determine behavior based on return codes. Review 0 as success and 3010 as soft reboot. | Prevent an installer-driven surprise reboot while honoring pending restart needs. |
| Requirements | x64, supported minimum Windows 11 release compatible with this build | Controls eligibility. Confirm the offered minimum against WS02. |
| Detection | Manually configure → MSI. Verify product code and enable product version check. Use Equals with the MSI product version for this fixed-release exercise. | Prevent an older build from silently satisfying this pilot. Revisit exact matching and product-code changes before upgrades. |
| Dependencies and supersedence | None planned for this clean pilot | Review separately if another release exists. |
| Assignments | Initially unassigned | Review the saved configuration and target before delivery. |

**Three questions to remember** Who receives the assignment? Can the device run it? How will Intune recognize success? Those map to assignment, requirements and detection.

## 6 · Assign and verify

1. Recheck that only WS02 is in `CS-Intune-App-Pilot-Devices`. Confirm there are no broad or conflicting assignments. Set **Required** for that device group only. Record the time and time zone.
2. Keep WS02 online. Request **Sync** from its Intune device page and allow processing time. The Intune Management Extension (IME) handles Win32 apps and can install automatically on eligible devices after assignment.
3. Check **Apps → All apps → the 7-Zip app → Device install status**. Record the reported state for WS02, time and any error code. The device overview's compliance field answers a different question.
4. On WS02, rerun Step 1 and the product check from Step 3. Compare product code and version with the intended release. In a regular Windows session, open 7-Zip File Manager, create an archive from a harmless test text file, extract it to a new folder and check its contents.
5. Claim successful delivery only when the earlier absence, app-specific Intune result, local version and functional test agree. If results disagree, keep the pilot open.

| Observation | Next check |
| --- | --- |
| No device result | Verify exact group membership, assignment, supported build, architecture, connectivity and last check-in. |
| Pending or failed | Check the Intune error and IME service with `Get-Service -Name IntuneManagementExtension`. Review `AppWorkload.log` for delivery and installer activity. |
| App works but Intune reports failure | Compare MSI code and product version with the rule. See `AppActionProcessor.log` for detection and applicability. |
| Installed before an assignment ran | Recheck the baseline. Record the pre-existing state and retest on a clean target. |

Private diagnostic folder on WS02 — `C:\ProgramData\Microsoft\IntuneManagementExtension\Logs`. Use `IntuneManagementExtension.log` for check-in and reporting. Record the smallest useful sanitized excerpt.

## 7 · Prove rollback and hand off

For a planned removal test after a confirmed Intune install, close 7-Zip. Remove the group from **Required** and check for any other effective install intent. Assign **Uninstall** to the same device group on the same app. Removing a Required assignment alone does not request removal. Sync, review device install status and rerun Step 1. Record absence, remove the test uninstall assignment and document the intended final state. If removal fails, pause rollout and review return codes and logs. Keep WS02 enrolled.

### Evidence register

Only mark a row complete once you have the evidence. The initial rows reflect lab observations supplied by the operator. Attach sanitized excerpts before publishing.

| Check | Status | Evidence to retain |
| --- | --- | --- |
| Workspace and edition | Observed | Folder names and EnterpriseEval output |
| Device identity and enrollment | Observed | Three dsregcmd fields and a sanitized Graph row for WS02 |
| Pre-install checks | Observed | Expected file returned False and the machine uninstall query returned 0 matches. Confirm shell bitness. |
| Assignment design | Decided | Device group for WS02 only. Keep user enrollment scope separate. |
| Target readiness | Pending | Device name, x64 architecture, 64-bit shell, supported build review and exact group membership |
| Source review | Pending | Release, filenames, official origins, verification outcome and input hashes |
| Local rehearsal | Pending | Install and removal exit codes, product code, version and clean recheck |
| Package | Pending | Tool version, package name, size and hash |
| Intune pilot | Pending | Sanitized program, requirements, detection and assignment settings |
| Delivery | Pending | WS02 app result, local product/version, archive test and timestamps |
| Recovery | Pending | Removal result, absence check, final assignment state and owner |

**Suggested repo location** `cedar-sound-m365-engineering/labs/03-win32-7zip/`. Keep binaries, packages, raw logs, sign-in information, tenant/device IDs and personal paths out of the public repo. This procedure uses a dedicated lab VM. It has not been run end to end.

### Technical references

- [Microsoft — Entra device state and dsregcmd](https://learn.microsoft.com/en-us/entra/identity/devices/troubleshoot-device-dsregcmd)
- [Microsoft — Compliance policy defaults](https://learn.microsoft.com/en-us/intune/intune-service/protect/device-compliance-get-started)
- [Microsoft — Package Win32 content](https://learn.microsoft.com/en-us/intune/app-management/deployment/create-win32-package)
- [Microsoft — Win32 wizard, System context and detection](https://learn.microsoft.com/en-us/intune/app-management/deployment/add-win32)
- [Microsoft — Windows Installer command options](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/msiexec)
- [Microsoft — Group assignments and uninstall intent](https://learn.microsoft.com/en-us/intune/app-management/deployment/assign-groups)
- [Microsoft — IME prerequisites and logs](https://learn.microsoft.com/en-us/intune/device-management/tools/management-extension-windows)
