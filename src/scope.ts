import type {Snapshot} from './model.ts'
import {advisory,compareRelease,correlate,fixed} from './correlation.ts'

type Entry={id:string,vendor:string,product:string}
type Link={asset:string,label:string,state:'Open finding'|'Potentially affected'|'Review required'|'Outside range'}
const normalize=(v:string)=>v.trim().toLowerCase().replace(/\s+/g,' ')
const productKey=(v:string,p:string)=>JSON.stringify([normalize(v),normalize(p)])
const sevenZip=productKey('7-Zip','7-Zip')
export function scopeInventory(s:Snapshot,rows:Entry[],range?:{id:string,sevenZipUpper:string|null},failed=false){
 const report=correlate(s,range,failed)
 const links=new Map<string,Link[]>()
 const products=new Map<string,Set<string>>()
 const gaps:string[]=[]
 function add(id:string,link:Link){
  if(!links.has(id))links.set(id,[])
  links.get(id)!.push(link)
 }
 function register(key:string,id:string){
  if(!products.has(key))products.set(key,new Set())
  products.get(key)!.add(id)
 }
 for(const r of rows)register(productKey(r.vendor,r.product),r.id)
 register(sevenZip,advisory)
 for(const f of s.findings){
  if(f.status==='Verified')continue
  if(!f.cve){gaps.push(f.asset+' · '+f.id+' · Missing CVE');continue}
  add(f.cve.toUpperCase(),{asset:f.asset,label:f.id+' · '+f.title,state:'Open finding'})
 }
 for(const row of s.software??[]){
  const key=productKey(row.vendor,row.product)
  const ids=products.get(key)
  const label=[row.vendor===row.product?'':row.vendor,row.product,row.version,row.architecture,row.source].filter(Boolean).join(' · ')
  if(!ids){gaps.push(row.asset+' · '+label+' · No exact catalog match');continue}
  for(const id of ids){
   const reviewed=key===sevenZip&&id===advisory&&!failed&&range?.id===id&&range.sevenZipUpper===fixed
   add(id,{asset:row.asset,label,state:reviewed?compareRelease(row.version):'Review required'})
  }
 }
 // The heading describes the target. Require an actual registration card.
 if(report.device&&s.identity.slice(1).some(row=>/^7-Zip(?:\s|$)/i.test(row.name)&&/^Display version =/i.test(row.detail))){
  for(const id of products.get(sevenZip)!)
   add(id,{asset:report.device,label:'7-Zip · Registry collector',state:id===advisory?report.decision:'Review required'})
 }else if(report.device)gaps.push(report.device+' · Collector has no usable 7-Zip registration')
 for(const e of s.evidence??[])if(e.area==='software')gaps.push(e.subject+' · Software note needs a structured record')
 return {links,gaps,report}
}
