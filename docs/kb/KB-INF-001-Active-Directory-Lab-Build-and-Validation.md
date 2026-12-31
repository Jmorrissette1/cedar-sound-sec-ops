# KB-INF-001 | Active Directory lab build and validation

## Repeat-lab checklist

**Starting condition:** For rebuild practice, use a separate disposable VMware network/VM set with no connection to the existing forest or company network. Do not promote or reconfigure the healthy DC01 again.

1. Create fresh guests with clean Windows installations and a conflict-free lab network. If reusing example names and IPs, keep the lab isolated from the original.
2. Follow steps 1–4 in order. Capture NIC settings before configuration, promotion preflight, DC health, DNS SRV records, client domain membership and secure channel output.
3. Stop if DNS, SYSVOL, or DC advertising fails; troubleshoot before joining clients.
4. After capturing evidence, shut down the isolated practice set. For another rebuild, start from clean guest images; never roll back a running multi-DC or production forest casually.

**Practice record:** Date/time, machine or snapshot alias, initial state, expected result, actual result, evidence path, issue/fix, final state. Mark deviations or untested gates.

**Scope:** Cedar Sound VMware reference lab | **Reviewed:** 2026-12-30 | **Owner:** Infrastructure Engineering

## Purpose
Build or validate an isolated Windows Server AD DS/DNS environment and a reference workstation. Keep cloud/Intune pilot WS02 separate from the isolated AD lab. The steps below are a reusable rebuild procedure plus verification; do not rerun configuration against a healthy existing domain.

## Reference topology

| Component | Known configuration |
|---|---|
| Hypervisor | VMware Workstation Pro |
| Network | VMnet2, private 10.50.10.0/24 |
| DC01 | Server 2022, 10.50.10.10/24, AD DS and DNS |
| Forest/domain | corp.example.test / CORP |
| WS01 | Windows 11, planned/previously configured 10.50.10.101/24, DNS DC01 |
| Internet | No default gateway intended on the isolated lab network |
| DC02 | Reserved for future cloud/hybrid exercise; not yet demonstrated |

The existing infrastructure build record is an earlier baseline. Recheck current network and membership rather than assuming each later planned change occurred.

## 1. Prepare isolated VMware network and guests
1. Open the Virtual Network Editor. Verify VMnet2 uses the intended subnet and is host-only. Check DHCP leases and static address inventory. Avoid IP conflicts; ping silence does not prove an address is unused.
2. Deploy supported Windows Server evaluation and Windows client media; verify source, activation, capacity, updates and VMware Tools. Use a separate temporary NAT network for clean, unjoined client staging if needed, then detach it before joining VMnet2. Do not bridge or dual-home the domain controller.
3. Verify console access and protected local/recovery credentials. Do not proceed if you cannot recover the guest.

On DC01, using elevated PowerShell, inspect network state before changes:

```powershell
hostname
Get-NetAdapter | Select-Object Name, Status, ifIndex
Get-NetIPConfiguration
Get-NetIPAddress -AddressFamily IPv4
```

On a **fresh, unconfigured guest only**, use the actual interface index after checking the IP is free. Configure a static IPv4 address and self DNS on the proposed first DC. Use no default gateway on the isolated network.

```powershell
$IfIndex = [int](Read-Host 'Verified lab NIC index')
New-NetIPAddress -InterfaceIndex $IfIndex -IPAddress '10.50.10.10' -PrefixLength 24 -ErrorAction Stop
Set-DnsClientServerAddress -InterfaceIndex $IfIndex -ServerAddresses '10.50.10.10'
```

Rename a new server to DC01 before promotion; reboot and verify the name. If an address already exists, inspect and reconcile it rather than adding a duplicate.

## 2. Install and promote the first domain controller
**New disposable forest only. Never rerun promotion on existing DC01.** Use a protected Directory Services Restore Mode password and review prerequisites. These are standard rebuild commands, not a transcript of the original promotion.

```powershell
Install-WindowsFeature AD-Domain-Services -IncludeManagementTools
Import-Module ADDSDeployment
Test-ADDSForestInstallation -DomainName 'corp.example.test' -DomainNetbiosName 'CORP' -InstallDns
# After reviewing preflight and accepting the planned reboot:
Install-ADDSForest -DomainName 'corp.example.test' -DomainNetbiosName 'CORP' -InstallDns
```

Supply the DSRM password via the secure prompt; never hardcode or commit it. Reboot after successful promotion. Validate the following before joining clients.

```powershell
Import-Module ActiveDirectory
Get-ADDomain | Select-Object DNSRoot, NetBIOSName, DomainMode
Get-ADForest | Select-Object RootDomain, ForestMode
Get-ADDomainController -Filter * |
    Select-Object HostName, IPv4Address, Site, IsGlobalCatalog
Get-Service NTDS,DNS,Netlogon,KDC,DFSR,ADWS
Get-SmbShare -Name SYSVOL,NETLOGON
Resolve-DnsName -Name '_ldap._tcp.dc._msdcs.corp.example.test' -Type SRV
nltest.exe /dsgetdc:corp.example.test
netdom.exe query fsmo
dcdiag.exe /test:Advertising /test:Services /test:SysVolCheck
```

Expected: DC01 advertises, core services run, both shares exist, SRV lookup returns the DC and diagnostics pass. A single DC does not establish replication redundancy. Inspect DFS Replication logs for current errors, not merely historical success.

```powershell
Get-WinEvent -FilterHashtable @{
    LogName = 'DFS Replication'
    StartTime = (Get-Date).AddDays(-2)
} -ErrorAction SilentlyContinue |
    Where-Object Id -in 1206,4602 |
    Select-Object TimeCreated, Id, Message
```

Historical Cedar Sound evidence: DC01 existed as a global catalog; DFSR initialization event 4602 was reported following earlier warning; DC locator worked. Rerun and retain dated outputs and the version of Test-DomainControllerHealth.ps1 when presenting live.

## 3. Prepare and validate WS01
From the VMware console, verify the client is attached only to VMnet2. Rename if necessary; verify it afterward. Inspect interface index, addresses, routes and DNS. On an unconfigured lab NIC only, after confirming the address is free:

```powershell
$IfIndex = [int](Read-Host 'Verified WS01 lab NIC index')
New-NetIPAddress -InterfaceIndex $IfIndex -IPAddress '10.50.10.101' -PrefixLength 24 -ErrorAction Stop
Set-DnsClientServerAddress -InterfaceIndex $IfIndex -ServerAddresses '10.50.10.10'
Resolve-DnsName 'dc01.corp.example.test' -Type A
Resolve-DnsName '_ldap._tcp.dc._msdcs.corp.example.test' -Type SRV
nltest.exe /dsgetdc:corp.example.test
```

If joining an unjoined client after verifying DNS and local recovery:

```powershell
$Credential = Get-Credential
Add-Computer -DomainName 'corp.example.test' -Credential $Credential -PassThru -ErrorAction Stop
# Restart only after successful join.
```

Use an authorized delegated join account, not routine Domain Admin credentials. Verify after restart:

```powershell
Get-CimInstance Win32_ComputerSystem | Select-Object Name,Domain,PartOfDomain
Get-NetIPConfiguration
Test-ComputerSecureChannel -Verbose
nltest.exe /dsgetsite
```

Test standard domain-user sign-in and local recovery. Run the secure-channel test on a member, not a DC. The client IP and OU preparations were reported; this KB does not assert a completed join, secure-channel result or user sign-in without new evidence.

## 4. OU and group design
Review the Cedar Sound parent OU and Workstations/Groups children:

```powershell
Get-ADOrganizationalUnit -Filter * |
    Select-Object Name, DistinguishedName, ProtectedFromAccidentalDeletion
```

Use the existing group scripts and group nesting walkthrough. Inspect both groups; preview changes with WhatIf; apply only the intended global role group → domain local permission group link; verify by identity and repeat to test idempotency. AGDLP nesting is not itself OU delegation. A separate least-privilege join-account test is required before claiming delegation is complete.

## 5. Troubleshooting and rollback
- Client cannot find DC: inspect real NIC subnet, routes, DNS server, SRV lookup, logs and firewall; never point a domain member at public DNS as a substitute.
- SYSVOL absent: investigate DFSR, service state, events and advertising; do not force recovery procedures blindly.
- Join fails: check connectivity, time, permissions, stale machine object and exact error.
- Before destructive directory or network changes, preserve console and recovery access. Revert only the documented change; do not restore arbitrary old DC snapshots as a production recovery plan.
- Collect baseline and after-state, script revision, timestamps and sanitized output.

## Evidence and next steps
DC01 forest/DNS and initial health observations are established. WS01 network configuration and OU structure were reported. Fresh client join and sign-in evidence, FSMO role handling, replication, independent recovery and Azure DC02 are separate outstanding objectives.

Detailed build/procedure source: Cedar-Sound-Build.md. DC Locator/time practice: Lab-2.1-Runbook.pdf (rehearsal, not a verified result).

**Interview debrief:** I isolated the lab, deployed AD DS and DNS, confirmed directory advertising and DNS service discovery, and built a reference workstation. I separate successful health checks from domain membership, replication and recovery evidence.
