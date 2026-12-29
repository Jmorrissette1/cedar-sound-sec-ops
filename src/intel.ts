export type Connector<T> = {url:string, parse:(body:any)=>T}
export const validID = (s:string)=>/^CVE-\d{4}-\d{4,}$/.test(s)
function field(s:unknown){
 if(typeof s!=='string'||!s.trim()) throw Error('Missing field')
 return s.trim()
}
function day(s:unknown){
 const d=field(s)
 if(new Date(d).toISOString().slice(0,10)!==d) throw Error('Invalid date')
 return d
}
function probability(s:unknown){
 const value=field(s)
 if(!/^(0|1)(\.\d+)?$/.test(value)||Number(value)>1) throw Error('Invalid probability')
 return Number(value)
}
export const kev={
 url:'https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json',
 parse(b:any){
  if(!Array.isArray(b.vulnerabilities)||!b.count||b.vulnerabilities.length!==b.count) throw Error('Incomplete KEV')
  const ids=new Set<string>()
  const rows=b.vulnerabilities.map((v:any)=>{
   const id=field(v.cveID)
   if(!validID(id)||ids.has(id)) throw Error('Invalid or duplicate KEV ID')
   ids.add(id)
   return {id,product:field(v.product),vendor:field(v.vendorProject),title:field(v.vulnerabilityName),
    added:day(v.dateAdded),action:field(v.requiredAction),ransomware:field(v.knownRansomwareCampaignUse)}
  }) as {id:string,product:string,vendor:string,title:string,added:string,action:string,ransomware:string}[]
  return {version:field(b.catalogVersion),released:new Date(field(b.dateReleased)).toISOString(),rows}
 }
}
export function epss(id:string){
 if(!validID(id)) throw Error('Invalid CVE')
 return {url:'https://api.first.org/data/v1/epss?cve='+id,parse(b:any){
  if(b.status!=='OK'||b.data?.length!==1||b.data[0].cve!==id) throw Error('EPSS record unavailable')
  const r=b.data[0]
  return {id,score:probability(r.epss),percentile:probability(r.percentile),date:day(r.date)}
 }}
}
export function nvd(id:string){
 if(!validID(id)) throw Error('Invalid CVE')
 return {url:'https://services.nvd.nist.gov/rest/json/cves/2.0?cveId='+id,parse(b:any){
  const c=b.vulnerabilities?.[0]?.cve
  if(b.vulnerabilities?.length!==1||c?.id!==id||c.vulnStatus==='Rejected') throw Error('NVD record unavailable')
  const m=c.metrics?.cvssMetricV31?.find((x:any)=>x.source==='nvd@nist.gov')?.cvssData
  if(m&&(!Number.isFinite(m.baseScore)||m.baseScore<0||m.baseScore>10)) throw Error('Invalid CVSS')
  // Surface a simple product range for manual review only. Never evaluate complex CPE logic here.
  const bounds:string[]=[]
  for(const conf of c.configurations??[]){
   if(conf.negate||conf.operator==='AND') continue
   for(const node of conf.nodes??[]){
    if(node.negate||node.operator!=='OR') continue
    for(const r of node.cpeMatch??[]) if(r.vulnerable&&r.criteria.startsWith('cpe:2.3:a:7-zip:7-zip:*:')&&r.versionEndExcluding)
     bounds.push(field(r.versionEndExcluding))
   }
  }
  return {id,modified:field(c.lastModified),cvss31:m?Number(m.baseScore):null,sevenZipUpper:bounds.length===1?bounds[0]:null}
 }}
}
export async function collectFeed<T>(connector:Connector<T>,request=fetch){
 const response=await request(connector.url,{signal:AbortSignal.timeout(30000),redirect:'error'})
 if(!response.ok) throw Error('HTTP '+response.status)
 const data=connector.parse(await response.json())
 return {source:connector.url,retrieved:new Date().toISOString(),data}
}
