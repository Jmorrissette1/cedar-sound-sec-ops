# KB-M365-001 | Enroll a Windows endpoint and validate inventory with Microsoft Graph

## Repeat-lab checklist

**Starting condition:** Use the lab tenant, licensed pilot identity and either existing WS02 for read-only checks or a fresh disposable VM for enrollment practice.

1. For inventory-only repetition, leave WS02 enrolled. Record current registration, device identity and timestamp.
2. For enrollment repetition, use a clean disposable VM with a different device name; do not disconnect or retire a functioning managed device just to practice.
3. Repeat tenant checks, enroll the authorized VM, verify registration and Intune device record, then query Graph with read-only permission. Reconcile the unique ID and record current last sync.
4. Disconnect Graph when finished. Remove only the retired disposable lab device and any dedicated test assignments through the approved cleanup process; retain WS02.

**Practice record:** Date/time, machine or snapshot alias, initial state, expected result, actual result, evidence path, issue/fix, final state. Mark deviations or untested gates.

**Reviewed:** 2026-12-30 | **Reference:** WS02, Cedar Sound lab tenant | **Status:** One enrolled endpoint and Graph read verified.

## Purpose
Register and enroll a single Windows lab device, confirm the management relationship and collect a least-privilege inventory. Keep the employer tenant and personal devices out of scope; use authorized lab account only.

## 1. Tenant readiness
In Microsoft 365 admin center, confirm the tenant, available licenses and assignment to the pilot user. In Intune, check management authority and enrollment settings. Check the MDM user scope in Entra/Intune automatic enrollment configuration; target only the authorized pilot users and verify their required licensing. Do not broaden enrollment to all users or bypass Conditional Access. Record permissions and licensing at a non-sensitive level.

## 2. Enroll WS02
On the supported Windows pilot VM, open Settings → Accounts → Access work or school → Connect. Sign in with the licensed lab work account and complete required authentication and management prompts. Verify resulting management connection. This enrollment preserves local Windows sign-in in our registered-device scenario; it is not an AD or Entra join.

In the same user's session:

```powershell
hostname
dsregcmd.exe /status |
    Select-String 'AzureAdJoined','DomainJoined','WorkplaceJoined'
```

Observed for WS02: AzureAdJoined NO, DomainJoined NO, WorkplaceJoined YES. A registration flag alone does not demonstrate Intune enrollment. In the Intune admin center, Devices → All devices, find WS02 and check management, compliance, owner type, OS, device ID and sync. Confirm unique device identity. Compliance indicates evaluated policy state; it does not automatically prove a particular security control.

## 3. Establish a read-only Graph session
On the packaging or management workstation, use PowerShell 7. Install only needed modules if absent, using a trusted PSGallery source:

```powershell
$PSVersionTable.PSVersion
Install-Module Microsoft.Graph.Authentication -Scope CurrentUser
Install-Module Microsoft.Graph.DeviceManagement -Scope CurrentUser
Import-Module Microsoft.Graph.Authentication
Import-Module Microsoft.Graph.DeviceManagement
Connect-MgGraph -Scopes 'DeviceManagementManagedDevices.Read.All' -ContextScope Process
Get-MgContext | Select-Object Account,TenantId,Scopes
```

Verify the tenant and account privately before accepting consent or querying. These permissions are read-only and may require administrator consent depending on tenant policy. Do not use broad write scopes merely to read device inventory. Prior Cedar Sound experience used Graph modules 2.42.0 and PowerShell 7.7.1.

```powershell
$Devices = @(Get-MgDeviceManagementManagedDevice -All -ErrorAction Stop)
$Devices | Select-Object DeviceName,OperatingSystem,OSVersion,ComplianceState,
    ManagementAgent,ManagedDeviceOwnerType,EnrolledDateTime,LastSyncDateTime
$Pilot = @($Devices | Where-Object DeviceName -eq 'WS02')
$Pilot.Count
```

Observed: inventory moved from zero to one device; WS02 reported MDM, personal ownership, compliant, Windows build 10.0.26300.10251. Dates are historical; refresh for current state. A count of one does not prove enterprise inventory coverage.

## 4. Verify assignment group
In Entra → Groups → All groups, create or inspect a dedicated assigned security device group such as CS-Intune-App-Pilot-Devices. Confirm WS02 is a device member and matches Intune's Entra device identifier. Do not use duplicate names alone. Distinguish:
- Enrollment user scope decides who may enroll.
- Device group assignment decides which endpoints receive a policy/app.
- System install context executes machine-wide on the pilot.

Use KB-INT-001 for the successfully exercised Win32 deployment.

## 5. Troubleshoot and verify
- Empty Graph result: check correct tenant, license, consent/roles and enrollment, not merely the count.
- Command not found: check current PowerShell process and installed/imported modules; a module in one shell/user path may not appear in another.
- Conditional Access device-state error: inspect sign-in logs and device association; use an approved compliant access path. Do not disable security policy to bypass it.
- Device registered but absent from Intune: verify licensing, enrollment scope/restrictions, management connection and sync. Avoid duplicate enrollments and do not remove registrations indiscriminately.
- Multiple WS02 records: compare device ID and last check-in, reconcile stale identities under approved process before assigning software.

Disconnect-MgGraph when finished. Save sanitized output and note collection timestamp, scope, policy state, exclusions and errors. Keep raw IDs and account details private.

## Evidence boundary
One live managed endpoint, Graph read, and targeted Intune application installation are established. A standard user's full license-to-service-access workflow, Conditional Access enforcement and Exchange/SharePoint access have not been established by this evidence. See original pilot plan for those planned exercises.

References: [Microsoft — Enroll a Windows device](https://learn.microsoft.com/en-us/mem/intune/enrollment/quickstart-enroll-windows-device), [Graph managed device list](https://learn.microsoft.com/graph/api/intune-devices-manageddevice-list?view=graph-rest-1.0).

**Interview debrief:** I verified registration and MDM enrollment separately, queried the managed fleet with delegated read permissions, and used a dedicated device group to constrain software deployment.
