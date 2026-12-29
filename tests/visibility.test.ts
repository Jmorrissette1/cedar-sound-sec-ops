import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateSnapshot,coverage} from '../src/model.ts';
import {areas, feeds, newLab,addEvidence,appendLab,collect, type Evidence} from '../src/visibility.ts';
const demo=validateSnapshot(JSON.parse(readFileSync(new URL('../data/demo.json',import.meta.url),'utf8')));
const empty=newLab('2026-12-29T15:41:53Z');
const device={...empty,identity:[
 {name:'PILOT | 7-Zip 26.06 x64 local check',status:'Target detected',detail:'One registration.'},
 {name:'7-Zip 26.06',status:'MSI code matches',detail:'Display version = 26.06.00.0 | Product code = EXAMPLE'}]};
const record:Evidence={area:'compliance',source:'intune',status:'Unconfirmed',subject:'Pilot',detail:'No setting details',observedAt:'2026-12-29T17:00:00Z'};
test('Each source has a program area. Proposed infrastructure does not count as collected.',()=>{
 const mapped=new Set(areas.flatMap(a=>[...a.sources]));
 for(const key of Object.keys(feeds))assert.ok(mapped.has(key as keyof typeof feeds));
 assert.equal(areas.length,11);
 assert.equal(collect(demo).some(r=>r.area==='resilience'),false);
});
test('Empty lab provides no fleet denominator or false observations',()=>{
 assert.deepEqual(collect(empty),[]);assert.equal(coverage(empty.inventory).coveragePercent,null);
});
test('Two legacy collector cards describe a single observation',()=>{
 const rows=collect(validateSnapshot(device));assert.equal(rows.length,1);assert.equal(rows[0].area,'software');
 assert.match(rows[0].detail,/26.06.00.0/);assert.match(rows[0].detail,/MSI code matches/);
});
test('Append and export round trip preserve data, skip repeats and leave fleet totals unchanged',()=>{
 const combined=addEvidence(appendLab(empty,device),[record,record]);
 const again=appendLab(combined,device);
 const result=validateSnapshot(JSON.parse(JSON.stringify(again)));
 assert.equal(result.evidence?.length,2);assert.equal(collect(result)[0].source,'intune');
 assert.deepEqual(result.inventory,[]);assert.deepEqual(result.findings,[]);
 assert.equal(collect(appendLab(device,device)).length,1);
});
test('No mixing demo and lab. Never silently merge group counts or unrelated identity records',()=>{
 assert.throws(()=>appendLab(demo,device));assert.throws(()=>appendLab(empty,demo));
 assert.throws(()=>appendLab(empty,{...device,inventory:demo.inventory}));
 assert.throws(()=>appendLab(empty,{...device,identity:[device.identity[0],demo.identity[0]]}));
});
test('Malformed evidence rejected',()=>{
 for(const bad of [{source:'toString'},{source:'unknown'},{area:'fake'},{observedAt:'2026-02-30T03:00:00Z'},{status:'bad'},{subject:'  '},{detail:''}]){
  assert.throws(()=>validateSnapshot({...empty,evidence:[{...record,...bad}]}));
 }
});
