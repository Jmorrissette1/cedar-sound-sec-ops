import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateSnapshot} from '../src/model.ts'
import {scopeInventory} from '../src/scope.ts'
import {collect} from '../src/visibility.ts'
const input=()=>JSON.parse(readFileSync('examples/Cedar-Software-Demo.json','utf8'))
test('PowerShell export keeps parallel copies and no fleet totals',()=>{
 const data=validateSnapshot(input())
 assert.equal(data.software?.length,3)
 assert.equal(data.inventory.length,0)
 assert.equal(data.findings.length,0)
 const id='CVE-2025-0411'
 const links=scopeInventory(data,[],{id,sevenZipUpper:'24.09'}).links
 assert.deepEqual(links.get(id)?.map(x=>x.state),['Potentially affected','Outside range'])
 assert.equal(collect(data).filter(x=>x.area==='software').length,1)
})
test('Unreadable keys flag a partial inventory',()=>{
 const s=input()
 s.softwareCollection.unreadable=2
 assert.equal(collect(validateSnapshot(s))[0].status,'Action needed')
})
test('Invalid metadata rejected before display',()=>{
 const s=input()
 s.software[0].architecture={}
 assert.throws(()=>validateSnapshot(s),/metadata/)
 const t=input()
 t.softwareCollection.unreadable=-1
 assert.throws(()=>validateSnapshot(t),/summary/)
})
