import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advisory,compareRelease,correlate} from '../src/correlation.ts'
import type {Snapshot} from '../src/model.ts'
const rule={id:advisory,sevenZipUpper:'24.09'}
function sample(...versions:string[]):Snapshot{
 return {schemaVersion:1,environment:'Test',mode:'lab-import',asOf:'2026-12-29T10:00:00Z',
 inventory:[],infrastructure:[],findings:[],identity:[
  {name:'WS02 | 7-Zip 26.06 x64 local check',status:'Review needed',detail:'Machine registrations = '+versions.length+'. Standard 7z.exe present = True.'},
  ...versions.map(v=>({name:'7-Zip '+v+' (x64 edition)',status:'Review registration',detail:'Display version = '+v+'.00.0 | Windows Installer = True | Product code = example'}))
 ]}
}
test('numeric release boundary and padded MSI formats',()=>{
 for(const v of ['9.20','23.01','24.08'])assert.equal(compareRelease(v),'Potentially affected')
 for(const v of ['24.09','24.10','26.06.00.0'])assert.equal(compareRelease(v),'Outside range')
 for(const v of ['24.9','24.09 beta','26.06.1','', '2026.10'])assert.equal(compareRelease(v),'Review required')
})
test('registry version wins over desired version in heading',()=>{
 assert.equal(correlate(sample('24.08'),rule).decision,'Potentially affected')
})
test('new registration never hides old copy',()=>{
 assert.equal(correlate(sample('26.06','23.01'),rule).decision,'Potentially affected')
})
test('scoped exclusion preserves original snapshot',()=>{
 const s=sample('24.09','26.06'),before=JSON.stringify(s)
 assert.equal(correlate(s,rule).decision,'Outside range')
 assert.equal(JSON.stringify(s),before)
})
test('incomplete evidence cannot clear a product',()=>{
 const s=sample('26.06')
 for(const change of ['True','1.']) {
  const a=structuredClone(s)
  a.identity[0].detail=a.identity[0].detail.replace(change,'False')
  assert.equal(correlate(a,rule).decision,'Review required')
 }
 assert.equal(correlate(sample(),rule).decision,'Review required')
 s.identity[1].name='7-Zip 24.08'
 assert.equal(correlate(s,rule).decision,'Review required')
 s.identity[1].name='7-Zip Plus 26.06'
 assert.equal(correlate(s,rule).decision,'Review required')
})
test('no exclusion for simulated inventory or changed, absent or failed source',()=>{
 const s=sample('26.06')
 for(const range of [undefined,{...rule,id:'CVE-2024-0001'},{...rule,sevenZipUpper:'25.01'}])
  assert.equal(correlate(s,range).decision,'Review required')
 assert.equal(correlate(s,rule,true).decision,'Review required')
 assert.equal(correlate({...s,mode:'simulated'},rule).decision,'Review required')
})
test('appended notes require review before exclusion',()=>{
 const s=sample('26.06')
 s.evidence=[{area:'software',subject:'7-Zip',status:'Observed',source:'powershell',detail:'another copy',observedAt:s.asOf}]
 assert.equal(correlate(s,rule).decision,'Review required')
})
