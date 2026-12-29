# Cedar Sound | Deploy 7-Zip to one Windows VM with Intune

**Runbook 03 · Microsoft 365 engineering · In progress**  
**Target** WS02 only · **Package** Windows app (Win32) · **Proposed source** vendor x64 MSI  
**Resume at Step 3 · capture MSI detection evidence before removal.** The elevated local retry returned 0 and the operator confirmed 7-Zip installed on WS02. Leave it installed until you have recorded its version and product code. Removal, packaging, assignment and Intune delivery remain unverified. Before assignment, confirm the device ID privately, review build support and document the pilot decision for the unsigned MSI.

> **Decision to explain:** Can I deploy a machine-wide app to this VM without changing its Windows sign-in? WS02 is registered with Entra and enrolled in Intune. Microsoft supports registered devices for this workflow and directs us to use System install behavior. Keep the current identity configuration for this pilot. Revisit the separate Entra join objective if Casey needs to sign in to Windows.

## What the lab has established

| Evidence | Observed | What I can defend |
| --- | --- | --- |
| Physical host | PowerShell 7.7.1, Graph Authentication and DeviceManagement 2.42.0 | I can query inventory from the host. The delegated read scope does not grant app deployment privileges. |
| Host workspace | Tools, Source, Output, Scripts, Logs, Documentation, and 7Zip subfolders in Source and Output | The packaging layout exists. The listing showed no installer or prep tool. |
| WS02 | Windows 11 Enterprise Evaluation, EnterpriseEval. Graph reported OS version 10.0.26300.10251. | The edition and x64 architecture are confirmed. Exact build support is still under review. |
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

**Architecture check passed** — The device returned `WS02`, the system type was `x64-based PC` and `Shell64Bit` was `True`. The system type supports the x64 installer choice. The shell field describes the PowerShell process used to check the file and registry views. If the shell was 32-bit or the original window was closed, repeat the full baseline below in 64-bit PowerShell so the file and registry views are unambiguous.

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

**Portal · before any assignment.** Confirm the lab tenant, pilot license, app administration rights and current device check-in. Verify the saved user enrollment scope includes the intended pilot group. Confirm supported Windows build and enrollment prerequisites.

**Create the one-device pilot group**

1. In the [Entra admin center](https://entra.microsoft.com/), open **Entra ID → Groups → All groups**. Search for `CS-Intune-App-Pilot-Devices`. If it exists, verify its purpose, members and assignments before using it. Avoid modifying a group with unrelated assignments.
2. For a new group, choose **New group → Security**. Use the name above and **Assigned** membership. Suggested description — “Pilot Win32 app installation and removal on the WS02 lab VM.”
3. Under **Members**, select only the WS02 device object. Compare its Entra device ID privately with the Microsoft Entra device ID in Intune. If a duplicate name makes the target unclear, resolve it before proceeding.
4. Select **Create**, reopen **Members** and verify exactly one direct member, WS02, of type Device. Record the result without copying IDs. Leave app assignment for the deployment step.

**Membership evidence** — The redacted Entra screenshot shows the Direct members tab of `CS-Intune-App-Pilot-Devices`. It lists one member, `WS02`, of type Device. There are no direct user or nested group entries. This view does not show membership settings or prove a match to the Intune device ID.

**Panel walkthrough** — “I checked the pilot group before assigning software. It contained one device, WS02. I’ll recheck that scope at deployment and use the Intune install result and a local version check to verify delivery.”

**Scope decision · WS02 only**

- **Enrollment** — Keep the user group for determining who can auto-enroll.
- **Assignment** — Plan a Required assignment to the device group. Targeting Casey could bring other eligible managed devices into scope. Signing in alone does not trigger installation on every computer.
- **Execution** — Choose System for this Entra-registered VM. The installer runs in the machine context and our machine-wide installation affects all users of WS02. Review BYOD policy and consent before any comparable rollout to personal devices.

**How I would explain the decision** — “I wanted the first deployment to affect one VM. I chose a device group so I could verify exactly which machine was in scope, test installation and removal, and decide whether to expand the rollout.”

## 2 · Source and inspect the installer

### 2.1 · Check the staged MSI

The source listing showed `7z2606-x64.msi`, 2,003,456 bytes, last written 12/28/2026 11:38:19 PM as displayed. The time zone was not supplied. The filename and size alone cannot establish origin or integrity.

**Why I chose the vendor** — “A third-party site could distribute a Trojan disguised as the installer. I start with the vendor, then compare the file with a published reference and check who signed it. If the vendor’s own release was compromised, even a matching hash could describe a malicious file.”

The [WinGet 26.06 manifest](https://raw.githubusercontent.com/microsoft/winget-pkgs/master/manifests/7/7zip/7zip/26.06/7zip.7zip.installer.yaml) and [Scoop manifest](https://raw.githubusercontent.com/ScoopInstaller/Main/master/bucket/7zip.json) listed the same SHA-256 for this exact x64 MSI at review time. Both reference the same upstream release. Use this value only for this file and version.

**Troubleshooting the first attempt** — `Join-Path` received a null `$Source`. The prompt showed the current folder, but moving there did not initialize the variable. The installer path was missing, so the hash, signature and filename commands all failed before they could inspect the MSI. Switching from Windows PowerShell to PowerShell 7 started a separate session. The retry explicitly initialized the paths and succeeded. The original error identified a missing variable, with no evidence of a version incompatibility.

**How to recover** — Start with the first error. Define the source directory explicitly, then check that the file exists before reading it. On the physical host, paste this whole read-only block into PowerShell 7 from any folder under the same user account.

```powershell
$Source = Join-Path $HOME 'CedarSound\Intune\Source\7Zip'
$Installer = Join-Path $Source '7z2606-x64.msi'

if (-not (Test-Path -LiteralPath $Installer -PathType Leaf)) {
    throw "File not found at $Installer"
}

$ExpectedHash = '6DC822569E777D9A3ECD5FFCBC22B55600AF87E6C5D9810A64E8566CF5A4AF9F'
$ActualHash = Get-FileHash -LiteralPath $Installer -Algorithm SHA256 -ErrorAction Stop
$Signature = Get-AuthenticodeSignature -LiteralPath $Installer -ErrorAction Stop

[pscustomobject]@{
    FileName        = Split-Path $Installer -Leaf
    HashMatch       = $ActualHash.Hash -eq $ExpectedHash
    SignatureStatus = $Signature.Status
    Publisher       = $Signature.SignerCertificate.Subject
} | Format-List
```

- **HashMatch False** — Stop. Recheck version, architecture, installer format and download origin before proceeding.
- **HashMatch True** — The bytes match the catalog reference. Review the signature separately. A valid signature still requires checking the publisher.
- **NotSigned or another unexpected status** — Keep the installer unexecuted. Record the result and investigate the source and trust evidence. An absent signature alone does not establish malware.

**Observed on retry**

| Check | Output | What it establishes |
| --- | --- | --- |
| File | `7z2606-x64.msi` | The selected x64 MSI was inspected. |
| HashMatch | `True` | The calculated SHA-256 matched the reference above. |
| SignatureStatus | `NotSigned` | Windows found no Authenticode signature for the MSI. |
| Publisher | Blank | No signer certificate identified a publisher. |

**Operator report** — The installer came from the vendor site and the malware scan returned no detections. The scan tool, time and output were not supplied. For a reproducible record, keep a sanitized scan result and the source URL with the hash. Omit temporary download tokens.

### Decision exercise · 150 workstations by Friday

**Recommendation** — Hold the broad rollout. If policy permits this unsigned MSI, start with WS02 alone. This is a proposed plan. No exception, enforcement change or rollout has been approved or performed in this exercise.

**Remaining risk** — A compromised upstream package could match the catalog hash and evade a malware scan. Authenticode could not establish the publisher. The proposed installer runs as System, so limiting standard users’ permissions alone cannot contain a malicious installation.

| Proposed control | What I would verify on WS02 |
| --- | --- |
| Limit assignment to the pilot group | Confirm WS02 is the only target and check for overlapping assignments. Assignment limits delivery. Separate application control would be needed to restrict execution elsewhere. |
| Use least privilege | Keep the end user standard. Verify they can create and extract archives without elevation. |
| Evaluate child-process restrictions | Start in audit mode for 7-Zip File Manager. Open a harmless text file from an archive and inspect the events before considering enforcement. This control addresses runtime behavior, leaving installer trust as a separate question. |
| Test recovery | Verify detection and uninstall. Pause expansion for an unexpected alert, broken workflow or failed removal. |

**Ownership** — Engineering owns the recommendation, test evidence, rollback plan and update to the project manager. If an exception is required, identify the risk owner authorized by policy for this impact. Record the scope, decision, approver and review date. A CISO or VP may hold that authority. If approval or testing is incomplete by Friday, propose a revised schedule or an approved alternative.

**Panel rehearsal** — “I’d recommend a one-device pilot first. We have a hash match and a clean scan, but no authenticated publisher. I’d test normal use and removal, document the remaining risk and bring any required exception to the authorized owner. I’d report back before expanding beyond WS02.”

### 2.2 · Review both packaging inputs

**Observed on the packaging host** — PowerShell reported `IntuneWinAppUtil.exe` file version `6.2509.50.0`, signature status `Valid` and signer `Microsoft Corporation`. Its locally measured SHA-256 was `C1BA45B5CB939E84AF064BB7FF4B38FB3DFE33C8DC1078FD9B157672EAE671F6`. Keep this as a baseline for this copy. No independent tool hash comparison was reported. The Microsoft signature applies only to the packaging utility. The MSI remains unsigned.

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

### WS02 transfer check · passed on retry

**Observed** — WS02 returned `FileName 7z2606-x64.msi` and `HashMatch False`. The displayed object read existing variables. It did not show the raw digest or confirm a successful file read. The operator confirmed that the calculation had been skipped. Running the full check on WS02 returned `HashMatch True` for `7z2606-x64.msi`. The first display did not establish a file integrity failure.

**Optional troubleshooting if this recurs** — Run this entire block on WS02. If the mismatch persists, repeat on the original packaging host under the original user profile. Keep both files in place while investigating.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $Path = if ($env:COMPUTERNAME -eq 'WS02') {
        'C:\CedarLab\7Zip\7z2606-x64.msi'
    } else {
        Join-Path $HOME 'CedarSound\Intune\Source\7Zip\7z2606-x64.msi'
    }
    $Expected = '6DC822569E777D9A3ECD5FFCBC22B55600AF87E6C5D9810A64E8566CF5A4AF9F'
    $File = Get-Item -LiteralPath $Path
    $Actual = (Get-FileHash -LiteralPath $File.FullName -Algorithm SHA256).Hash
    [pscustomobject]@{
        Computer = $env:COMPUTERNAME
        FileName = $File.Name
        Bytes = $File.Length
        Actual = $Actual
        Expected = $Expected
        Match = $Actual -eq $Expected
    } | Format-List
}
```

- **Read error** — Resolve the path or access problem first. No hash verdict is available.
- **WS02 matches** — Record the fresh result. The earlier comparison alone cannot establish what caused the discrepancy.
- **Host matches and WS02 differs** — Keep the original evidence. Transfer a fresh copy from the verified host to a separate folder and recheck it before use.
- **Host differs** — Stop using both copies. Recheck the exact version, architecture, format and official source. Keep the original reference value unchanged.

### Local install history · 1603 followed by 0

| Attempt | Evidence | Interpretation |
| --- | --- | --- |
| First local run | MSI exit code 1603. Transfer hash matched. | Generic installation failure. No original log excerpt or elevation check was supplied. |
| Elevated retry | MSI exit code 0. Operator confirmed the application was installed on WS02. | Local installation succeeded. Running elevated resolved the immediate problem. The precise cause of the first failure remains unconfirmed. |

**How I would explain it** — “I reran the silent install as administrator and got exit code zero. I checked the application on WS02 separately. Elevation is my leading explanation for the first failure. I would use the original log to confirm that before recording it as the cause.”

If both attempts used the same log filename, the retry may have replaced the first log. Confirm its timestamp and result before attributing entries to the failure. Future rehearsals below use a distinct log per attempt.

**Read-only triage on WS02** — The interactive exercise specified `C:\CedarLab\7Zip\Install.log`. The earlier runbook used `$env:TEMP\Cedar-7Zip-install.log`. Use the log matching the failed attempt. If both are missing, review the Windows Application event log for MsiInstaller events around the attempt.

```powershell
$Log = 'C:\CedarLab\7Zip\Install.log'
if (-not (Test-Path -LiteralPath $Log -PathType Leaf)) {
    $Log = Join-Path $env:TEMP 'Cedar-7Zip-install.log'
}
$Failure = Select-String -LiteralPath $Log -SimpleMatch 'Return value 3' -Context 20,0 -ErrorAction Stop |
    Select-Object -First 1
if ($Failure) {
    $Failure.Context.PreContext
    $Failure.Line
} else {
    Get-Content -LiteralPath $Log -Tail 30
}
```

Look for the first specific error and the action that failed. An action return value of 3 maps to the 1603 failure. Keep the raw log private. Record the redacted error, diagnosis, corrective action and retest separately. Do not assume a permissions problem from the exit code alone.

### Local rehearsal · retain the install command for future clean runs

**Disposable test VM only.** Use a clean, separate test VM if available. If using WS02, complete the removal and baseline recheck before assigning the app. A local test cannot demonstrate Intune delivery.

1. If the lab owner accepts the unsigned MSI for a one-VM rehearsal, record the decision and date. On WS02, create `C:\CedarLab\7Zip` and copy only `7z2606-x64.msi` there. Keep the packaging utility on the host. Start 64-bit PowerShell as administrator inside WS02.
2. The block below installs the exact reviewed MSI silently on WS02. The checks stop the test on another computer, a different file or a detected existing installation. Keep the log private.

```powershell
if ($env:COMPUTERNAME -ne 'WS02') { throw 'Run only on WS02.' }
$Setup = 'C:\CedarLab\7Zip\7z2606-x64.msi'
$Expected = '6DC822569E777D9A3ECD5FFCBC22B55600AF87E6C5D9810A64E8566CF5A4AF9F'
if ((Get-FileHash -LiteralPath $Setup -Algorithm SHA256 -ErrorAction Stop).Hash -ne $Expected) {
    throw 'MSI hash mismatch.'
}
$Keys = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
$Existing = Get-ItemProperty -Path $Keys -ErrorAction SilentlyContinue |
    Where-Object DisplayName -like '7-Zip*'
if ($Existing -or (Test-Path "$env:ProgramFiles\7-Zip\7z.exe")) {
    throw '7-Zip already detected. Review the baseline.'
}
$Log = Join-Path 'C:\CedarLab\7Zip' ("Install-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$Install = @{
    FilePath = "$env:SystemRoot\System32\msiexec.exe"
    ArgumentList = ('/i "{0}" /qn /norestart /L*v "{1}"' -f $Setup, $Log)
    Wait = $true
    PassThru = $true
    ErrorAction = 'Stop'
}
$Result = Start-Process @Install
$Result.ExitCode
```

3. A zero exit code indicates installer success. For 3010, record a restart requirement and complete a controlled reboot before verification. Investigate other unexpected codes using the log.

**Why the version matters** — In this hypothetical exercise, releases before 26.06 are affected. An old copy of `7z.exe` could satisfy a file-existence rule and cause Intune to skip the update. That creates a false positive for installation of the target release. The local version still needs verification. This example makes no claim about an actual 7-Zip advisory.

**Proposed dashboard follow-up** — Reconcile the expected device list with software inventory. Capture device, product, observed version, source and last successful observation. Compare against the affected versions in the applicable advisory. Preserve the original finding until a fresh observation verifies the fix.

| Evidence | Reporting decision |
| --- | --- |
| Affected version observed | Assign remediation and a due date. |
| Fresh evidence confirms a fixed version and no remaining affected copy | Verify remediation for this finding. |
| Version missing, ambiguous or stale | Show unknown and investigate the inventory gap. Keep any prior finding open. |
| Suspicious activity or confirmed exploitation | Track in incident response with supporting endpoint evidence, separately from patch status. |

**Walkthrough** — “I’d show how many devices need the fix, how many we verified and how many we couldn’t assess. I’d check endpoint alerts separately because a version number alone can’t tell me whether an attacker exploited a device.”

**Current step · read-only detection check.** Use 64-bit PowerShell on WS02. Confirm the registration while the manual installation is still present.

```powershell
$Key = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
Get-ItemProperty -Path $Key |
    Where-Object DisplayName -like '7-Zip*' |
    Select-Object DisplayName, DisplayVersion, WindowsInstaller,
        @{Name='ProductCode'; Expression={$_.PSChildName}} |
    Format-List
```

For the 26.06 x64 MSI, the [WinGet manifest](https://raw.githubusercontent.com/microsoft/winget-pkgs/master/manifests/7/7zip/7zip/26.06/7zip.7zip.installer.yaml) lists `{23170F69-40C1-2702-2606-000001000000}`. This is the reference product code. Record the observed values separately. Expect one MSI entry with `WindowsInstaller` equal to 1. If missing or unexpected, investigate before removal. In a standard user session, open 7-Zip File Manager and test creating and extracting an archive with a harmless text file.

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
| Pre-install checks | Observed | Expected file returned False and the machine uninstall query returned 0 matches. |
| Assignment design | Decided | Device group for WS02 only. Keep user enrollment scope separate. |
| Architecture check | Passed | WS02 · x64-based PC · Shell64Bit True |
| Pilot group membership | Observed | Entra Direct members shows only WS02, type Device. Object ID redacted. |
| Target readiness | Pending | Privately match the Entra device ID, review build support and confirm group settings before assignment. |
| Installer staging | Observed | 7z2606-x64.msi, 2,003,456 bytes in the source listing |
| MSI check | Observed | HashMatch True, SignatureStatus NotSigned, publisher blank |
| MSI source and scan | Operator report | Vendor site and no detections. Scan details were not supplied. |
| Prep tool | Observed | Microsoft Corporation, Valid, file version 6.2509.50.0. Local hash in 2.2. |
| Pilot decision | Pending | Record whether the lab owner accepts the unsigned MSI for WS02 only. |
| WS02 transfer verification | Passed | WS02 · 7z2606-x64.msi · HashMatch True after running the full check. |
| Local installation | Confirmed by operator | First attempt 1603. Elevated retry 0. Operator verified 7-Zip on WS02. Underlying cause unconfirmed. |
| Local detection and removal | Pending | Product code, version, uninstall exit code and clean recheck |
| Package | Pending | Tool version, package name, size and hash |
| Intune pilot | Pending | Sanitized program, requirements, detection and assignment settings |
| Delivery | Pending | WS02 app result, local product/version, archive test and timestamps |
| Recovery | Pending | Removal result, absence check, final assignment state and owner |

**Suggested repo location** `cedar-sound-m365-engineering/labs/03-win32-7zip/`. Keep binaries, packages, raw logs, sign-in information, tenant/device IDs and personal paths out of the public repo. This procedure uses a dedicated lab VM. It has not been run end to end.

### Technical references

- [Microsoft — Windows Installer action return values](https://learn.microsoft.com/en-us/windows/win32/msi/logging-of-action-return-values)
- [Microsoft — Exploit protection and child-process audit mode](https://learn.microsoft.com/en-us/defender-endpoint/exploit-protection-reference#dont-allow-child-processes)
- [Microsoft — Create and verify Entra groups](https://learn.microsoft.com/en-us/entra/fundamentals/how-to-manage-groups)
- [Microsoft — Entra device state and dsregcmd](https://learn.microsoft.com/en-us/entra/identity/devices/troubleshoot-device-dsregcmd)
- [Microsoft — Compliance policy defaults](https://learn.microsoft.com/en-us/intune/intune-service/protect/device-compliance-get-started)
- [Microsoft — Package Win32 content](https://learn.microsoft.com/en-us/intune/app-management/deployment/create-win32-package)
- [Microsoft — Win32 wizard, System context and detection](https://learn.microsoft.com/en-us/intune/app-management/deployment/add-win32)
- [Microsoft — Windows Installer command options](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/msiexec)
- [Microsoft — Group assignments and uninstall intent](https://learn.microsoft.com/en-us/intune/app-management/deployment/assign-groups)
- [Microsoft — IME prerequisites and logs](https://learn.microsoft.com/en-us/intune/device-management/tools/management-extension-windows)
