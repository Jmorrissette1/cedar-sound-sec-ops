# DC Locator and time hierarchy — source lab sheet (text)

## Repeat-lab checklist

**Starting condition:** Use the isolated domain-joined client and healthy DC. Verify network and device identity before each run.

1. Repeat the locator, site and time-source checks in the source lab sheet. Record commands, output, time and expected source.
2. If discovery fails, inspect DNS and connectivity first; if time differs, inspect hierarchy and sync status. Do not change DC clocks or time configuration just to force a failure.
3. Reset only an explicitly created disposable client test change and verify final state. Keep each rehearsal output separately.

**Practice record:** Date/time, machine or snapshot alias, initial state, expected result, actual result, evidence path, issue/fix, final state. Mark deviations or untested gates.

CEDAR SOUND       /       ENTERPRISE ENGINEERING                                         LAB 2.1        •       DAY 02


DC Locator and time hierarchy
Can we verify the current sign-in path before the branch opens?
VMnet2     /   10.50.10.0/24            DC01   /   10.50.10.10          corp.example.test



 01      Establish the baseline                                                                        DC01       /    ELEVATED

         Keep v0.1 intact. Confirm the forest root, role holder, current DCs and AD subnet mappings.
         Use the lab DNS server. Compare both LDAP SRV target sets with eligible DCs on TCP 389.

          netdom.exe query fsmo
          Get-ADDomainController -Filter * | Select-Object HostName, Site
          Get-ADReplicationSubnet -Filter * | Select-Object Name, Site


 02      Observe discovery from a domain member                                                                       MEMBER VM

         Record the active IPv4 address, DNS resolver, site, returned DC and both site fields. Save raw
         output and each exit code. Compare the address with the most specific AD subnet match.

          nltest.exe /dsgetsite
          nltest.exe /dsgetdc:corp.example.test /force
          w32tm.exe /stripchart /computer:dc01.corp.example.test /samples:3 /dataonly


 03      Verify each time source independently                                             ROOT PDC    /   MEMBER       /    HOST

         On both guests, capture the commands below. On DC01, check VMware Tools periodic sync and
         verify startup and resume settings on the host. Save source, stratum and last successful sync.

          w32tm.exe /query /configuration
          w32tm.exe /query /status /verbose
          w32tm.exe /query /peers

         Only the verified root PDC may sample the approved external peer. Without a path, record the
         gap and keep isolation intact. Save Before notes and run the health script on DC01.


 04      Write the prediction before touching the clock                                         DISPOSABLE MEMBER ONLY

         Record the predicted offset, discovery result, authentication outcome and evidence. Confirm
         local console access, a working time service and a recovery path. Leave DC01 and the host alone.
         Advance only the test member by six minutes. Repeat the probes promptly. Save the observed
         error or event with its record ID and the Fault report. Keep a successful logon in the record too.


 05      Restore, verify and report                                                                        MEMBER       /    DC01

         Restore the member to trusted current time. Resync and repeat the same probes. Verify that
         the member offset is back near baseline. Save After separately. Investigate any remaining gap.

          w32tm.exe /resync /rediscover



  Decision rule
  0 All checks pass         1 A check failed   2 Evidence is incomplete or collection failed
  Require live evidence and a verified recovery. One DC cannot prove branch failover or root cause.


16 DEC 2026         /       Operator guide and references in START-HERE.md                                                  1 / 1
