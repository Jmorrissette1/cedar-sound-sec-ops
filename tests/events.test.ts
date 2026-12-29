import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {timeline,mergeEvents,sources} from '../src/events.ts'
import {validateSnapshot} from '../src/model.ts'
import {appendLab} from '../src/visibility.ts'
const load=(name:string)=>validateSnapshot(JSON.parse(readFileSync('examples/Cedar-'+name+'.json','utf8')))
const sample=()=>load('Events-Demo')
test('PowerShell fixture covers all sources, newest first',()=>{
 const rows=timeline(sample())
 assert.equal(rows.length,7)
 assert.equal(new Set(rows.map(x=>x.source)).size,sources.length)
 assert.equal(rows[0].source,'Software')
 assert.equal(rows.at(-1)?.id,'4625/101')
})
test('Batch merge preserves original findings, timestamps, inventory and mode through export',()=>{
 const s=load('Risk-Practice'),initial=JSON.stringify(s)
 const merged=mergeEvents(s,[sample(),load('Software-Demo'),sample()])
 assert.equal(merged.added,10)
 assert.equal(merged.duplicates,7)
 assert.equal(JSON.stringify(s),initial)
 const restored=validateSnapshot(JSON.parse(JSON.stringify(merged.next)))
 assert.deepEqual(restored.findings,s.findings)
 assert.equal(restored.software,undefined)
 assert.equal(restored.asOf,s.asOf)
 assert.equal(timeline(restored).find(x=>x.id==='4625/101')?.collectedAt,sample().asOf)
 assert.equal(mergeEvents(restored,[sample()]).added,0)
})
test('No duplicate software when the software snapshot is already open',()=>{
 const s=load('Software-Demo')
 assert.equal(mergeEvents(s,[s]).added,0)
})
test('Cross-mode import, ambiguous append and conflicting event replay rejected',()=>{
 const s=sample(),lab=sample()
 lab.mode='lab-import'
 assert.throws(()=>mergeEvents(s,[s,lab]),/separate/)
 assert.throws(()=>appendLab(lab,lab),/Event logs/)
 const changed=sample()
 changed.events![0].outcome='Success'
 assert.throws(()=>mergeEvents(s,[changed]),/Conflicting/)
})
test('Malformed source, outcome, timestamp, extra fields and record limits rejected',()=>{
 for(const props of [{at:'2026-02-30T12:00:00Z'},{at:'2026-12-29'},{source:'Custom'},{outcome:'OK'},{token:'no'},{asset:''}]){
  const s=sample()
  Object.assign(s.events![0],props)
  assert.throws(()=>validateSnapshot(s),/Invalid event/)
 }
 const s=sample()
 assert.throws(()=>validateSnapshot({...s,events:Array(5001).fill(s.events![0])}),/5,000/)
})
