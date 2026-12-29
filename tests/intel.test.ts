import test from 'node:test'
import assert from 'node:assert/strict'
import {kev,epss,nvd,collectFeed} from '../src/intel.ts'
const id='CVE-2025-0411'
const row={cveID:id,vendorProject:'Example',product:'Tool',vulnerabilityName:'Example',dateAdded:'2025-01-12',requiredAction:'Update',knownRansomwareCampaignUse:'Unknown'}
const catalog={catalogVersion:'1',dateReleased:'2025-01-13',count:1,vulnerabilities:[row]}
test('KEV normalizes one CVE',()=>assert.equal(kev.parse(catalog).rows[0].id,id))
test('KEV rejects truncation and duplicates',()=>{
 assert.throws(()=>kev.parse({...catalog,count:2}))
 assert.throws(()=>kev.parse({...catalog,count:2,vulnerabilities:[row,row]}))
})
test('EPSS preserves zero and rejects unavailable or invalid scores',()=>{
 const score=(epss:string)=>({status:'OK',data:[{cve:id,epss,percentile:'0',date:'2026-12-29'}]})
 assert.equal(epss(id).parse(score('0')).score,0)
 for(const s of ['','2','abc'])assert.throws(()=>epss(id).parse(score(s)))
 assert.throws(()=>epss(id).parse({status:'OK',data:[]}))
})
test('NVD keeps missing severity unknown and checks CVE identity',()=>{
 const body={vulnerabilities:[{cve:{id,lastModified:'2026-01-01'}}]}
 assert.equal(nvd(id).parse(body).cvss31,null)
 assert.throws(()=>nvd('CVE-2025-0001').parse(body))
})
test('HTTP failure cannot masquerade as empty catalog',async()=>{
 await assert.rejects(collectFeed(kev,async()=>new Response('',{status:429})),/429/)
})
