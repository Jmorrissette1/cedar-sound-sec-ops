import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {scopeInventory} from '../src/scope.ts'
import {validateSnapshot} from '../src/model.ts'
import {appendLab,newLab} from '../src/visibility.ts'
const sample=()=>validateSnapshot(JSON.parse(readFileSync('examples/Cedar-Inventory-Practice.json','utf8')))
const rule={id:'CVE-2025-0411',sevenZipUpper:'24.09'}
const entries=[{id:rule.id,vendor:'7-Zip',product:'7-Zip'},{id:'CVE-2025-9999',vendor:'Other',product:'7-Zip'}]
test('Only cataloged products enter scope and multiple installations keep their own decisions',()=>{
 const {links,gaps}=scopeInventory(sample(),entries,rule)
 assert.deepEqual([...links.keys()],[rule.id])
 assert.deepEqual(links.get(rule.id)?.map(x=>x.state),['Potentially affected','Outside range'])
 assert.equal(gaps.length,1)
})
test('Vendor mismatch and ambiguous products never trigger fuzzy matching',()=>{
 const s=sample()
 s.software=s.software!.slice(0,1)
 s.software[0].vendor='Unknown'
 assert.equal(scopeInventory(s,entries,rule).links.size,0)
 s.software[0].vendor=' 7-ZIP '
 s.software[0].product='7-Zip Plus'
 assert.equal(scopeInventory(s,entries,rule).links.size,0)
 s.software[0].product='7-ZIP'
 assert.equal(scopeInventory(s,entries,rule,true).links.get(rule.id)?.[0].state,'Review required')
})
test('No catalog fallback with only a target heading, inventory counts or notes',()=>{
 const s=newLab('2026-12-29T00:00:00Z')
 s.identity=[{name:'WS02 | 7-Zip 26.06 x64 local check',status:'Review needed',detail:'Machine registrations = 0. Standard 7z.exe present = False.'}]
 s.inventory=[{name:'7-Zip',source:'Test',discovered:1,enrolled:1,unsupported:0,decommissioned:0}]
 assert.equal(scopeInventory(s,entries,rule).links.size,0)
})
test('Unlisted explicit IDs remain in scope until verification',()=>{
 const s=validateSnapshot(JSON.parse(readFileSync('examples/Cedar-KEV-Practice.json','utf8')))
 assert.ok(scopeInventory(s,[]).links.has(rule.id))
 s.findings[0].status='Verified'
 assert.equal(scopeInventory(s,entries,rule).links.size,0)
})
test('Reject incomplete software records and lossy append',()=>{
 const s=sample()
 s.mode='lab-import'
 assert.throws(()=>appendLab(newLab(s.asOf),s))
 assert.throws(()=>validateSnapshot({...s,software:[{asset:'WS02'}]}))
})
