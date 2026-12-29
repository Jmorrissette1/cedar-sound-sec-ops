import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateSnapshot} from '../src/model.ts'
import {rankFinding,compareRisk} from '../src/risk.ts'
const sample=()=>validateSnapshot(JSON.parse(readFileSync('examples/Cedar-Risk-Practice.json','utf8')))
test('Ranks each tier, leaves due dates intact and puts unmitigated DC ahead of mitigated portal',()=>{
 const s=sample(),before=JSON.stringify(s)
 const ranks=new Map(s.findings.map(f=>[f.id,rankFinding(f,s)]))
 const queue=[...s.findings].sort((a,b)=>compareRisk(a,b,ranks))
 assert.deepEqual(queue.map(f=>f.asset),['CFO-PC','DC01','WEB-01','OPS-03','LAB-04','LAB-05'])
 assert.deepEqual(queue.map(f=>ranks.get(f.id)?.priority),['P0','P1','P1','P2','P3','P4'])
 assert.equal(ranks.get(queue[0].id)?.provisional,true)
 assert.equal(JSON.stringify(s),before)
})
test('Reachable critical public KEV override requires confirmed applicability',()=>{
 const s=sample(),f=s.findings[1]
 f.exposure='Internet-facing'
 f.risk!.simulated={exploited:true,cvss:3,epss:0}
 assert.equal(rankFinding(f,s).priority,'P0')
 f.risk!.applicability='Pending'
 assert.equal(rankFinding(f,s).priority,'P1')
 f.risk!.applicability='Confirmed'
 f.risk!.reachable=false
 assert.equal(rankFinding(f,s).priority,'P1')
})
test('An installed, undocumented or expired control cannot suppress emergency action',()=>{
 const s=sample(),f=s.findings[2]
 const r=f.risk!
 r.control='Verified'
 assert.equal(rankFinding(f,s).priority,'P0')
 r.evidence='Specific protection tested'
 r.validThrough='2026-12-28'
 assert.equal(rankFinding(f,s).priority,'P0')
 r.validThrough='2026-12-29'
 assert.equal(rankFinding(f,s).priority,'P1')
})
test('Exception review stays active, verification removes urgency',()=>{
 const s=sample(),f=s.findings[2]
 f.status='Exception review'
 f.risk!.patch='Unavailable'
 assert.match(rankFinding(f,s).response,/exception/)
 assert.equal(rankFinding(f,s).level,0)
 f.status='Verified'
 assert.equal(rankFinding(f,s).priority,'Verified')
})
test('Reject simulated signals in lab imports, linked practice IDs and invalid probabilities',()=>{
 const s=sample()
 assert.throws(()=>validateSnapshot({...s,mode:'lab-import'}))
 s.findings[0].cve='CVE-2025-0411'
 assert.throws(()=>validateSnapshot(s))
 delete s.findings[0].cve
 s.findings[0].risk!.simulated!.epss=94
 assert.throws(()=>validateSnapshot(s))
})
test('Legacy findings remain provisional, absent scores are not zero',()=>{
 const s=sample(),f=s.findings[5]
 delete f.risk
 const d=rankFinding(f,s)
 assert.ok(d.provisional)
 assert.equal(d.signals.epss,undefined)
 assert.equal(d.priority,'P3')
})
test('Imported threat signals raise priority and low EPSS never offsets known exploitation',()=>{
 const s=sample(),f=s.findings[5]
 delete f.risk!.simulated
 f.cve='CVE-2025-0411'
 assert.equal(rankFinding(f,s,{epss:0.7}).priority,'P2')
 assert.equal(rankFinding(f,s,{cvss:9.5}).priority,'P2')
 assert.equal(rankFinding(f,s,{exploited:true,epss:0}).priority,'P1')
})
test('Same public service moves ahead when the verified mitigation expires',()=>{
 const s=sample(),f=s.findings[0]
 f.risk!.criticality='Critical'
 f.risk!.simulated!.exploited=true
 assert.equal(rankFinding(f,s).priority,'P1')
 assert.equal(rankFinding(f,{...s,asOf:'2027-01-03T01:00:00Z'}).priority,'P0')
})
test('Without a mitigation an internal critical KEV stays P1 and retains monitoring guidance',()=>{
 const s=sample(),f=s.findings[1]
 assert.equal(rankFinding(f,s).priority,'P1')
 assert.match(rankFinding(f,s).response,/monitoring/)
})
