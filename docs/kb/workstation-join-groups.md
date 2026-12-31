# Verify workstation join groups

## Repeat-lab checklist

**Starting condition:** Use the dedicated lab groups and read actual membership before writing. Preserve the original link state.

1. Run the inspection and preview steps. If the desired link already exists, verify idempotency rather than adding it again.
2. For mutation practice use a separate test group pair with matching scopes, no production privileges, and record the starting membership.
3. Apply the intended link, verify membership, rerun to check idempotency, then undo only the link you added and confirm initial state. Never remove existing membership you did not add.
4. Test actual delegated permissions separately; membership alone is not proof of effective join rights.

**Practice record:** Date/time, machine or snapshot alias, initial state, expected result, actual result, evidence path, issue/fix, final state. Mark deviations or untested gates.

**Cedar Sound · DC01 · Windows PowerShell 5.1 with the ActiveDirectory module**

[Handbook](../README.md) · [Build record](../architecture/Cedar-Sound-Build.md)

**Question** · Does `DL-Workstation-Join` directly contain `GG-Workstation-Join`? One member could be a different group or account. Check the identity of the member.

**Starting evidence · December 23, 2026.** Interactive queries on DC01 showed both security groups in the Groups OU under Cedar Sound. The scopes and descriptions matched. Each group had zero direct members. A repeated creation check preserved the global group's GUID. Nesting, delegated rights and a WS01 join are separate checks. The packaged scripts have only been exercised with simulated directory responses.

## Start with two reads

On DC01, open Windows PowerShell in the project root. A fresh session works. Keep the four group scripts together under `scripts`. They target `DC01.corp.example.test` using the current Windows identity. Read access is enough for this step. For an isolated guest, copy the reviewed files through your usual lab transfer method.

```powershell
Import-Module ActiveDirectory -ErrorAction Stop
.\scripts\Test-CedarGroup.ps1 | Format-Table -AutoSize
.\scripts\Test-CedarGroupNesting.ps1
```

| Result | Decision |
| --- | --- |
| Two rows say `Match` | The two names, scopes, categories, descriptions and locations agree with the plan. Check direct membership separately. |
| `Missing` | The search found no matching account or target name. Check the OU, domain and read access before considering creation. |
| `Conflict` or `Drift` | Stop. Inspect the object and the listed fields. The scripts leave existing settings alone. |
| Command failed | Check the module, DC01, DNS, permissions and OU. Do not treat an error as an empty result. |
| `IsDirectMember = True` | The link already exists. Skip the change. Review any other members separately. |

## Preview one change

In this lab the initial values should be `False`, `GGMemberCount = 0` and `DLMemberCount = 0`. If existing membership differs, review who would gain access before continuing. Check the direction in the preview.

```powershell
.\scripts\Set-CedarGroupNesting.ps1 -WhatIf
```

Expect `WouldAdd` with GG as the **member** and DL as the **parent**. The preview reports the current state, so `IsDirectMember` stays false. If both groups already match, you can skip the creation script entirely.

## Apply and verify

Use a lab account with permission to change membership on the parent. Approve only the displayed link. Re-read both groups, then preview the same operation again.

```powershell
.\scripts\Set-CedarGroupNesting.ps1 -Confirm
.\scripts\Test-CedarGroupNesting.ps1
.\scripts\Set-CedarGroupNesting.ps1 -WhatIf
```

| Point in this lab | Direct member | GG count | DL count | Other DL members |
| --- | --- | --- | --- | --- |
| Starting observation | False | 0 | 0 | 0 |
| Expected after adding the link | True | 0 | 1 | 0 |

The first change should say `Added`. A repeat should say `Unchanged`. The change script reads the groups again on DC01 and compares both GUIDs. If that check fails, inspect the live state before retrying. A write might have succeeded even if verification failed.

This link is one step in AGDLP. Accounts go in the global role group. The domain local group receives the role group. The Workstations OU would receive a separate delegation for that domain local group. These scripts make no OU permission changes and add no technicians. A separate least-privilege join test is still needed.

## If a group is missing in a fresh lab

The Groups OU must already exist. The read script keeps both definitions together. The creation script checks both before its first write. It skips matches and stops on conflicting settings. Creation is sequential. If the second write fails, inspect the first group before retrying.

```powershell
.\scripts\New-CedarGroup.ps1 -WhatIf
```

After reviewing the target, run `.\scripts\New-CedarGroup.ps1 -Confirm` to create missing groups. Repeat both read checks. If you suspect a previous group was deleted, investigate its identity and prior permissions before recreating it. A reused name cannot restore an old security identity.

## Undo just the link

Only undo a link this change added. Verify both groups, review subsequent access changes and preview removal by identity. Leave existing groups and unrelated memberships intact.

```powershell
$state = .\scripts\Test-CedarGroupNesting.ps1 -Detailed
if ($state.IsDirectMember) {
    $undo = @{
        Identity    = [string]$state.ParentGUID
        Members     = @([string]$state.MemberGUID)
        Server      = $state.Server
        ErrorAction = 'Stop'
    }
    Remove-ADGroupMember @undo -WhatIf
}
```

To perform an approved rollback, replace `-WhatIf` with `-Confirm` in that block and run it again. Recheck the link and compare counts with the recorded starting values. No automated group deletion is included.

## Offline practice and handoff

From the repo root, run `.\tests\Test-CedarGroupsOffline.ps1` as a script. The tests substitute in-memory objects for AD commands. The same suite runs through `.\tests\Test-Lab.ps1` in the full repo patch. No live directory or credentials are needed. Keep the simulation separate from the live results.

For the handbook, record the date, server, initial counts, action, final counts, direct membership result and repeat result. Keep raw GUIDs and identities out of Git. Ask the next operator to explain why a count of one can fail verification.

Microsoft Learn · [Get-ADGroup](https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-adgroup) · [New-ADGroup](https://learn.microsoft.com/en-us/powershell/module/activedirectory/new-adgroup) · [Add-ADGroupMember](https://learn.microsoft.com/en-us/powershell/module/activedirectory/add-adgroupmember) · [Remove-ADGroupMember](https://learn.microsoft.com/en-us/powershell/module/activedirectory/remove-adgroupmember)
