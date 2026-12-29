import {exploitationIndex} from '../src/exploitation'
import {scopeInventory} from '../src/scope'
import {advisory,compareRelease,fixed} from '../src/correlation'
import type {Snapshot} from '../src/model'
import {useState,useMemo} from 'react'
import snapshot from '../data/intel.json'
import type {epss,nvd} from '../src/intel'
type Feed<T>={data?:T,retrieved?:string,failed?:string|null}
type Detail={first:Feed<ReturnType<ReturnType<typeof epss>['parse']>>,nist:Feed<ReturnType<ReturnType<typeof nvd>['parse']>>}
const details:Record<string,Detail>=snapshot.details
const feed=snapshot.catalog
const sorted=[...feed.data.rows].sort((a,b)=>b.added.localeCompare(a.added))
export const exploitation=exploitationIndex(sorted)
export function riskSignals(cve?:string){
 const id=cve?.toUpperCase()
 const data=id?details[id]:undefined
 const signal=exploitation.lookup(id)
 return {exploited:signal.knownExploited==='Yes',ransomware:signal.ransomware==='Known',
  epss:data?.first.failed?undefined:data?.first.data?.score,cvss:data?.nist.failed?undefined:data?.nist.data?.cvss31??undefined}
}
export const catalogVersion=feed.data.version
const byID=new Map(sorted.map(r=>[r.id,r]))
const filters=['All relevant','Known exploited','Ransomware','Pending review'] as const
type Filter=typeof filters[number]
function date(f?:Feed<unknown>){
 return (f?.failed?'Refresh failed · ':'')+(f?.retrieved?'Retrieved '+f.retrieved.slice(0,10):'No data')
}
export default function Intelligence({evidence}:{evidence:Snapshot}){
 const [filter,setFilter]=useState<Filter>('All relevant')
 const [example,setExample]=useState('')
 const source=details[advisory]?.nist
 const {links,report,gaps}=useMemo(()=>scopeInventory(evidence,sorted,source?.data,!!source?.failed),[evidence,source])
 const [outside,setOutside]=useState(false)
 function exportReview(){
  const payload={advisory,product:'7-Zip',fixed,scope:'Reported machine registrations only',...report,
   exploitation:exploitation.lookup(advisory),
   kevCatalog:{version:catalogVersion,retrieved:feed.retrieved,source:feed.source,failed:feed.failed},
   epss:details[advisory]?.first??null,nvd:source??null,exportedAt:new Date().toISOString()}
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url
  a.download='Cedar-'+advisory+'-review.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const [query,setQuery]=useState('')
 const [limit,setLimit]=useState(10)
 const key=query.toLowerCase().trim()
 const results:Record<Filter,string[]>={'All relevant':[],'Known exploited':[],'Ransomware':[],'Pending review':[]}
 const excluded:string[]=[]
 for(const [id,records] of links){
  const r=byID.get(id)
  if(![id,r?.vendor,r?.product,r?.title,...records.map(x=>x.asset+' '+x.label)].some(x=>x?.toLowerCase().includes(key)))continue
  if(records.every(x=>x.state==='Outside range')){excluded.push(id);continue}
  results['All relevant'].push(id)
  if(r)results['Known exploited'].push(id)
  if(r?.ransomware==='Known')results.Ransomware.push(id)
  if(records.some(x=>x.state==='Review required'||x.state==='Potentially affected'))results['Pending review'].push(id)
 }
 const matches=outside?excluded:results[filter]
 const ids=matches.slice(0,limit)
 const listed=matches.filter(id=>byID.has(id)).length
 function search(s:string){setQuery(s);setLimit(10)}
 return <section className="intel">
  <style>{`
   .intel .kev-search{container-type:inline-size}
   .intel .kev-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}
   .intel .kev-tabs button{padding:10px 6px;min-height:42px;line-height:1.35}
   .intel .kev-tabs button:hover{color:var(--ink);background:#192d37}
   .intel .kev-tabs button[aria-pressed=true]{color:#abf4d8;background:#244346;box-shadow:inset 0 -2px #81dbbb}
   .intel .kev-tabs span{font-variant-numeric:tabular-nums;margin-left:6px;font-weight:400}
   @container(max-width:760px){.intel .kev-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}}
   @container(max-width:330px){.intel .kev-tabs button{padding:7px 4px}.intel .kev-tabs span{display:block;margin:2px 0 0}}
  `}</style>
  <article className="kev-search"><p className="eyebrow">{evidence.mode==='simulated'?'Simulated inventory':'Imported inventory'} · {evidence.asOf.slice(0,10)}</p>
   <h2>Advisories for this environment</h2>
   {!!evidence.softwareCollection?.unreadable&&<p role="status">Partial inventory · {evidence.softwareCollection.unreadable} registry keys could not be read.</p>}
   <p>{evidence.environment} · KEV {catalogVersion} · {date(feed)} UTC</p>
   <div className="isearch"><input aria-label="Search inventory intelligence" placeholder="Asset, product, vendor or CVE" value={query} onChange={e=>search(e.target.value)}/>
   <button className="button secondary" onClick={()=>{setOutside(false);setFilter('All relevant');search('')}}>Reset</button></div>
   <div className="vis-switch kev-tabs" role="group" aria-label="Exploitation evidence">
    {filters.map(label=><button type="button" key={label} aria-pressed={!outside&&filter===label}
     onClick={()=>{setOutside(false);setFilter(label);setLimit(10)}}>
     {label}<span>{results[label].length.toLocaleString('en-US')}</span>
    </button>)}
   </div>
   <p role="status">{matches.length} {outside?'excluded':'matching'} {matches.length===1?'CVE':'CVEs'} · {listed} listed in KEV</p>
   {(outside||excluded.length>0)&&<button className="text-button" onClick={()=>{setOutside(!outside);setLimit(10)}}>{outside?'Return to relevant advisories':'Review outside-range CVEs ('+excluded.length+')'}</button>}
   {!links.size?<p className="ilocal">No linked advisories. Import a software inventory or open findings with CVE IDs. Inventory counts alone cannot establish exposure.</p>:
     !matches.length&&<p>{excluded.length&&!outside&&!results['All relevant'].length?'All matching records are outside the reviewed version range.':'No matches for this filter and search.'}</p>}
   {gaps.length>0&&<details><summary style={{cursor:'pointer'}}>Mapping gaps ({gaps.length})</summary>
    <ul>{gaps.map((g,i)=><li key={i}>{g}</li>)}</ul></details>}
   <p><small>Counts use distinct CVEs. A software match needs version review. A missing KEV entry leaves exploitation unknown.</small></p>
  </article>

  {ids.map(id=>{
   const r=byID.get(id), signal=exploitation.lookup(id)
   const d=details[id], e=d?.first.data, n=d?.nist.data
   return <article key={id}>
    <p className="eyebrow">{id} · CISA KEV · {signal.kev}</p>
    <h2>{r?.title??links.get(id)?.[0].label}</h2>
    <div className="ilocal">{links.get(id)?.map((x,i)=><p key={i}><b style={{color:x.state==='Potentially affected'?'#ffcb79':x.state==='Outside range'?'#81dbbb':x.state==='Open finding'?'#ff969d':'#96caff'}}>{x.asset} · {x.state}</b><br/>{x.label}</p>)}</div>
    {r&&<p>{r.vendor} / {r.product} · Ransomware use · {signal.ransomware} · Ongoing exploitation · {signal.ongoingActivity}</p>}
    {!r&&<p>Ransomware use · Unknown · Ongoing exploitation · Unknown</p>}
    <div className="iscores">
     <div><small>Known exploited in the wild</small><strong>{signal.knownExploited}</strong><small>{signal.kevAdded?'KEV added '+signal.kevAdded:'No KEV match in this snapshot'}</small></div>
     {d&&<>
     <div><small>FIRST EPSS · 30 days</small><strong>{e?(100*e.score).toFixed(2)+'%':'Unknown'}</strong><small>{e&&'Score date '+e.date+' · '}{date(d.first)}</small></div>
     <div><small>NVD CVSS v3.1 · severity</small><strong>{n?.cvss31?.toFixed(1)??'Unknown'}</strong><small>{date(d.nist)}</small></div>
    </>}
    </div>
    {id===advisory&&report.device&&links.get(id)?.some(x=>x.label==='7-Zip · Registry collector')&&<section aria-label="7-Zip applicability">
     <div className="ilocal" aria-live="polite">
      <h3 style={{color:report.decision==='Potentially affected'?'#ffcb79':report.decision==='Outside range'?'#81dbbb':'#96caff'}}>{report.decision}</h3>
      {report.device&&<p>Imported evidence · {report.device} · {report.versions.join(', ')||'No validated version'} · {report.observedAt}</p>}
      {report.provenance&&<p>{report.provenance}</p>}
      <p>{report.reason}</p>
      <small>7-Zip before {fixed} · {advisory} · Snapshot assessment only. No changes to findings.</small>
     </div>
     <div className="isearch">
      {report.device&&<button className="button secondary" onClick={exportReview}>Export review</button>}
      <button className="button secondary" onClick={()=>setExample(example?'':'24.08')}>{example?'Close example':'Try example versions'}</button>
     </div>
     {example&&<div className="ilocal">
      <b style={{color:compareRelease(example)==='Potentially affected'?'#ffcb79':compareRelease(example)==='Outside range'?'#81dbbb':'#96caff'}}>Practice only · {example} · {compareRelease(example)}</b>
      <p>Try a release before the fix, the first fixed release or a later release. Examples stay separate from imported evidence and exports.</p>
      <div className="isearch">{['24.08','24.09','26.06','Unknown'].map(v=><button key={v} className="button secondary" aria-pressed={example===v} onClick={()=>setExample(v)}>{v}</button>)}</div>
     </div>}
    </section>}
    {id===advisory&&n?.sevenZipUpper===fixed&&!source?.failed&&<small>Reviewed 7-Zip range · Before {fixed}</small>}
    {r&&!outside&&<p><b>CISA action</b> · {r.action}</p>}
    {!d&&<small>EPSS and NVD details not loaded. Request this ID during the next refresh.</small>}
   </article>
  })}
  {matches.length>limit&&<button className="button secondary" onClick={()=>setLimit(limit+10)}>Show 10 more</button>}
  <p>Sources · CISA KEV mirror, FIRST EPSS and NVD. This product uses data from the NVD API but is not endorsed or certified by the NVD.</p>
 </section>
}
