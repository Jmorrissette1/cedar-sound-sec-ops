'use client';
import './cedar-visibility.css';
import { useEffect, useRef, useState } from 'react';
import demo from '../data/demo.json';
import {ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Legend} from 'recharts';
import { coverage, findingMetrics, isOverdue, validateSnapshot, ageBuckets, activityBuckets, type Snapshot, type Finding, type Severity } from '../src/model';

import {Summary,Visibility} from './Visibility';
import KnowledgeBase from './KnowledgeBase';
import {collect,localEvidence,newLab,type Area} from '../src/visibility';
import {timeline,mergeEvents,sources,outcomes} from '../src/events'
import {rankFinding,compareRisk,targets,names,type Decision} from '../src/risk'
import Intelligence,{exploitation,catalogVersion,riskSignals} from './Intelligence';
const views=['Overview','Visibility','Asset inventory','Vulnerabilities','Identity & endpoint','Infrastructure','Program governance','Threat intelligence','Event logs','Knowledge base'] as const;
type View=typeof views[number];
const notes=[
  {question:'How would you establish a security program with limited direction?',talk:'I start with a measurable baseline, determine business risk and ownership, then turn gaps into a prioritized remediation plan. The dashboard summarizes the program; it does not replace the evidence.',proof:'Show the calculated coverage, the critical queue and the SLA backlog.'},
  {question:'What can the team actually see?',talk:'I separate source evidence from conclusions. A local software check can establish the installed version. Fleet coverage needs an inventory and vulnerability status needs an assessment.',proof:'Compare Program areas and Data sources. Open a missing area, identify the next check and explain which owner would follow up.'},
  {question:'How do you know which assets are actually covered?',talk:'Reconcile unique assets across discovery sources first. Exclusions need a documented business reason and compensating controls. I measure enrolled assets against eligible assets, and I show absolute gaps as well as percentages.',proof:'Explain the denominator, the 99% target, and why unsupported appliances still need a security plan.'},
  {question:'How do you prioritize remediation and verify that risk is reduced?',talk:'Severity and response priority are separate decisions. Exposure, exploitation, asset criticality and business impact affect priority. I assign an owner and due date, require evidence and rescan before closing. Exceptions require approval, expiration and controls.',proof:'Open an overdue critical finding and the pending-verification example.'},
  {question:'How would you secure identity and manage endpoints?',talk:'Apply least privilege and staged policies. Intune reports endpoint compliance while Conditional Access decides access using signals. For a non-Store app, package the installer as Win32, configure silent commands and detection, then pilot.',proof:'Identify the proposed controls and show any collected endpoint evidence.'},
  {question:'How do you design resilient identity and recovery?',talk:'Separate redundancy from recoverability. Replication is not backup. Validate DNS, SYSVOL, replication and System State backup freshness, then test restore. Document FSMO ownership, role transfer and recovery procedures.',proof:'Show the available infrastructure records and identify any missing health checks.'},
  {question:'How will you operate this program and empower a junior engineer?',talk:'Define ownership, SLAs, exception review, reporting and runbooks. I document procedures so another engineer can repeat each check. Review risk with stakeholders and teach the team how to perform and verify routine work.',proof:'Review the policy draft, 30/60/90-day roadmap and handoff standards.'},
  {question:'Does a KEV match mean we are exposed?',talk:'Check product, version and configuration first. Rank confirmed findings using exploitation evidence, business impact and exposure.',proof:'Trace an advisory to an asset or open Mapping gaps to explain what evidence is missing.'},
  {question:'How do you consolidate evidence across systems?',talk:'I keep each source, event ID and UTC timestamp. A failed sign-in by itself does not establish compromise. I check related records and gaps in collection.',proof:'Import a second event file, replay it to demonstrate duplicate handling and export the combined snapshot.'},
  {question:'How do you make engineering work repeatable?',talk:'I capture procedures, evidence, safe starting conditions and next checks so another engineer can repeat the work.',proof:'Open the Win32 deployment, explain the troubleshooting and show the repeat-lab checklist.'}
];
const format=(n:number)=>new Intl.NumberFormat('en-US').format(n);
const pct=(n:number|null)=>n===null?'N/A':(Math.round(n*10)/10).toString()+'%';
const tone=(s:string)=>s==='Critical'?'critical':s==='High'?'high':s==='Medium'?'medium':s==='Verified'?'good':s==='Low'?'low':s==='Open'?'neutral':s==='Design'||s==='Planned'?'neutral':'info';
function Badge({children,kind='neutral'}:{children:React.ReactNode;kind?:string}){return <span className={'badge '+kind}>{children}</span>}
function Metric({label,value,detail,kind=''}:{label:string;value:string;detail:string;kind?:string}){return <article className={'metric '+kind}><span className="metric-label">{label}</span><strong>{value}</strong><span className="metric-detail">{detail}</span></article>}
function Panel({title,subtitle,children,action}:{title:string;subtitle?:string;children:React.ReactNode;action?:React.ReactNode}){return <section className="panel"><div className="panel-heading"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>{children}</section>}
function Priority({decision:d}:{decision:Decision}){
 return <Badge kind={['critical','high','medium','info','low','good'][d.level]}>{d.priority}</Badge>
}
function RiskDetails({finding:f,decision:d}:{finding:Finding;decision:Decision}){
 const c=f.risk
 return <section className="risk-explanation">
  <h3><Priority decision={d}/> {names[d.level]??'Closed'}{d.provisional?' · Provisional':''}</h3>
  <p>{d.reason}</p>
  {d.level!==5&&<p><b>Proposed target · {d.target}</b> · Recorded due date remains {f.due}.</p>}
  <p>{d.response}</p>
  <dl>
   <div><dt>Applicability</dt><dd>{c?.applicability??'Pending'}</dd></div>
   <div><dt>Asset criticality</dt><dd>{c?.criticality??'Unknown'}</dd></div>
   <div><dt>Data sensitivity</dt><dd>{c?.sensitivity??'Unknown'}</dd></div>
   <div><dt>Reachable</dt><dd>{c?.reachable===undefined?'Unknown':c.reachable?'Yes':'No'}</dd></div>
   <div><dt>CVSS</dt><dd>{d.signals.cvss?.toFixed(1)??'Unknown'}</dd></div>
   <div><dt>EPSS</dt><dd>{d.signals.epss===undefined?'Unknown':(100*d.signals.epss).toFixed(2)+'%'}</dd></div>
  </dl>
  <p><b>Control</b> · {d.control}</p>
  {!!d.gaps.length&&d.level!==5&&<p><b>Check</b> · {d.gaps.join(', ')}</p>}
  <p>{d.practice?'Practice scenario · All threat signals are simulated.':'Threat inputs · Bundled snapshot, KEV '+catalogVersion+'. Missing scores remain unknown.'}</p>
 </section>
}
function FindingTable({findings,asOf,onSelect,compact=false,ranks}:{ranks:Map<string,Decision>;findings:Finding[];asOf:string;onSelect:(f:Finding)=>void;compact?:boolean}){
 return <div className="table-scroll"><table><thead><tr><th>Priority</th><th>Finding / asset</th><th>Severity</th>{!compact&&<th>Owner</th>}<th>Due date</th><th>Status</th></tr></thead><tbody>{findings.length?findings.map(f=><tr key={f.id}><td><Priority decision={ranks.get(f.id)!}/><small>{ranks.get(f.id)!.target}{ranks.get(f.id)!.provisional?' · Provisional':''}</small></td><td><button className="text-button finding-link" onClick={()=>onSelect(f)}>{f.title}</button><small>{f.id} · {f.asset}</small>{f.cve&&<small>{f.cve} · {exploitation.listed(f)?'Known exploited':'Exploitation unknown'}</small>}</td><td><Badge kind={tone(f.severity)}>{f.severity}</Badge></td>{!compact&&<td>{f.owner}</td>}<td><span className={isOverdue(f,asOf)?'overdue':''}>{f.due}</span>{isOverdue(f,asOf)&&<small className="overdue">Overdue</small>}</td><td><Badge kind={tone(f.status)}>{f.status}</Badge></td></tr>):<tr><td colSpan={compact?5:6} className="empty">No findings match these filters.</td></tr>}</tbody></table></div>
}
function SoftwareRegister({snapshot,open}:{snapshot:Snapshot;open:()=>void}){
 const [term,setTerm]=useState('')
 const [limit,setLimit]=useState(25)
 const all=snapshot.software??[], meta=snapshot.softwareCollection
 const rows=all.filter(row=>[row.asset,row.product,row.vendor,row.displayName,row.displayVersion,row.architecture,row.publisher,row.version,row.source].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
 return <Panel title="Software registrations" subtitle={rows.length+' of '+all.length+' records · '+snapshot.asOf.slice(0,19).replace('T',' ')+' UTC'} action={<button className="text-button" onClick={open}>Review advisories</button>}>
  {meta&&<p className="body-text">{meta.scope} · {meta.unnamed} unnamed skipped · {meta.unreadable} unreadable</p>}
  {!!meta?.unreadable&&<p className="notice" role="status">Partial inventory. Recheck registry access before relying on coverage.</p>}
  <div className="filters"><input type="search" aria-label="Search software" placeholder="Product, version, device or publisher" style={{width:'min(100%,360px)'}} value={term} onChange={e=>{setTerm(e.target.value);setLimit(25)}}/></div>
  <div className="table-scroll"><table><thead><tr><th>Software / asset</th><th>Registered version</th><th>Architecture</th><th>Reported date</th><th>Source</th></tr></thead>
   <tbody>{rows.slice(0,limit).map((row,i)=><tr key={i}>
    <td><strong>{row.displayName||row.product}</strong><small>{row.asset} · {row.publisher||row.vendor}</small></td>
    <td>{row.displayVersion||row.version}{row.version==='Unknown'&&row.displayVersion&&<small>Check version mismatch</small>}</td>
    <td>{row.architecture||'Unknown'}</td><td>{row.installDate||'Unknown'}</td>
    <td>{row.source}<small>Match as {row.vendor} / {row.product}</small></td>
   </tr>)}</tbody></table></div>
  {!rows.length&&<p>No matching registrations.</p>}
  {rows.length>limit&&<button className="button secondary" onClick={()=>setLimit(limit+25)}>Show more software</button>}
 </Panel>
}
type SnapshotAlert={title:string;detail:string;category:string;kind:string;action?:string;run?:()=>void}

function AlertsPage({items,snapshot,back,previous}:{items:SnapshotAlert[];snapshot:Snapshot;back:()=>void;previous:string}){
 const heading=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[])
 return <section className="alerts-page" aria-labelledby="alerts-heading">
  <div className="page-heading">
   <div><p className="eyebrow">Current snapshot</p>
    <h1 id="alerts-heading" tabIndex={-1} ref={heading}>Alerts</h1>
    <p className="intro">{snapshot.environment} · {snapshot.asOf.slice(0,16).replace('T',' ')} UTC</p>
   </div>
   <button className="button secondary" onClick={back}>Back to {previous}</button>
  </div>
  <div className="panel alert-list">
   <div className="alert-context">
    <strong>{items.length} {items.length===1?'notice':'notices'}</strong>
    <Badge kind={snapshot.mode==='simulated'?'medium':'info'}>{snapshot.mode==='simulated'?'Simulated data':'User-imported data'}</Badge>
   </div>
   {items.map(item=><article key={item.title} className="alert-row">
    <div><Badge kind={item.kind}>{item.category}</Badge>
     <h2>{item.title}</h2><p>{item.detail}</p>
    </div>
    {item.run&&<button className="button secondary" onClick={item.run}>{item.action}</button>}
   </article>)}
  </div>
  <p className="body-text">Opening Alerts clears the unread count. Notices stay here until the snapshot changes.</p>
 </section>
}

function EventLogs({snapshot,update,exportData}:{snapshot:Snapshot;update:(s:Snapshot)=>void;exportData:()=>void}){
 const [query,setQuery]=useState(''),[source,setSource]=useState('All'),[outcome,setOutcome]=useState('All')
 const [limit,setLimit]=useState(25),[feedback,setFeedback]=useState(''),[error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const file=useRef<HTMLInputElement>(null)
 const current=useRef(snapshot)
 current.current=snapshot
 const rows=timeline(snapshot)
 const visible=rows.filter(r=>(source==='All'||r.source===source)&&(outcome==='All'||r.outcome===outcome)&&
  [r.source,r.id,r.asset,r.detail,r.at,r.outcome].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 function reset(){setQuery('');setSource('All');setOutcome('All');setLimit(25)}
 async function add(files:File[]){
  if(!files.length||busy)return
  setFeedback('');setError('');setBusy(true)
  try{
   if(files.length>10||files.some(f=>f.size>2_000_000)||files.reduce((n,f)=>n+f.size,0)>8_000_000)throw Error('Select up to 10 JSON files, 2 MB each and 8 MB total.')
   const batches=[]
   for(const f of files){
    try{batches.push(validateSnapshot(JSON.parse(await f.text())))}
    catch(e){throw Error(f.name+' · '+(e instanceof SyntaxError?'Invalid JSON':e instanceof Error?e.message:'Invalid file'))}
   }
   if(!file.current||current.current!==snapshot)return
   const result=mergeEvents(snapshot,batches)
   update(result.next);reset()
   setFeedback(files.length+' files processed · '+result.added+' added · '+result.duplicates+' duplicates skipped')
  }catch(e){setError((e instanceof Error?e.message:'Unable to import')+' No changes made.')}
  finally{if(file.current)file.current.value='';setBusy(false)}
 }
 return <>
  <style>{`
   .events-tools{display:flex;flex-wrap:wrap;gap:8px}
   .event-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(126px,1fr));gap:10px;margin-bottom:18px}
   .event-grid button{text-align:left;color:var(--muted);border:1px solid var(--border);background:var(--panel);padding:12px 14px;border-radius:9px;font-size:12px}
   .event-grid strong{display:block;font-size:22px;color:var(--ink)}
   .event-grid button[aria-pressed=true]{border-color:var(--green);background:#173937;color:var(--green)}
   .event-grid button:hover{border-color:#81dbbb}
   .event-table td{max-width:340px;overflow-wrap:anywhere;white-space:normal}
   .event-table td:first-child{min-width:125px}
   .event-table td:last-child{min-width:190px}
   .event-help{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
  `}</style>
  <div className="event-grid" role="group" aria-label="Event source">
   {['All',...sources].map(v=><button key={v} aria-pressed={source===v} onClick={()=>{setSource(v);setLimit(25)}}>{v==='All'?'All sources':v}<strong>{v==='All'?rows.length:rows.filter(r=>r.source===v).length}</strong></button>)}
  </div>
  <Panel title="Event timeline" subtitle={visible.length+' of '+rows.length+' records · Newest first'} action={<div className="events-tools">
    <button className="button secondary" onClick={exportData}>Export combined snapshot</button>
    <button className="button primary" disabled={busy} onClick={()=>file.current?.click()}>{busy?'Reading files…':'Add event files'}</button>
    <input hidden multiple accept=".json,application/json" type="file" ref={file} aria-label="Event files" onChange={e=>add(Array.from(e.target.files??[]))}/>
   </div>}>
   <p className="event-help">Add event and software records only. Your existing findings and inventory stay in place. Export to keep this session.</p>
   {feedback&&<p role="status" className="body-text">{feedback}</p>}
   {error&&<p className="notice error" role="alert">{error}</p>}
   {snapshot.eventNotes?.map(note=><p className="event-help" key={note}>{note}</p>)}
   <div className="filters"><label className="search-label"><input aria-label="Search events" type="search" placeholder="Device, application, event ID or activity" value={query} onChange={e=>{setQuery(e.target.value);setLimit(25)}}/></label>
   <button className="text-button" onClick={reset}>Reset filters</button></div>
   <div className="vis-switch risk-filters" role="group" aria-label="Event outcome">{['All',...outcomes].map(v=><button key={v} aria-pressed={outcome===v} onClick={()=>{setOutcome(v);setLimit(25)}}>{v}</button>)}</div>
   {!rows.length?<p className="body-text">No events collected. {snapshot.mode==='simulated'?'Use Import snapshot for your first lab file, or add simulated files to this demo.':'Add lab event files to this snapshot.'}</p>:
    !visible.length?<p>No records match the current filters.</p>:
    <div className="table-scroll"><table className="event-table"><thead><tr><th>Time · UTC</th><th>Source</th><th>Device / app</th><th>Outcome</th><th>Activity / ID</th></tr></thead><tbody>
     {visible.slice(0,limit).map((r,i)=><tr key={i}><td>{r.at.slice(0,10)}<small>{r.at.slice(11,19)}</small></td><td>{r.source}</td><td>{r.asset}</td><td><Badge kind={r.outcome==='Failure'?'critical':r.outcome==='Success'?'good':r.outcome==='Review'?'medium':'info'}>{r.outcome}</Badge></td><td>{r.detail}{r.source!=='Software'&&<small>{r.id}</small>}<small>Collected {r.collectedAt?.slice(0,16).replace('T',' ')}</small></td></tr>)}
    </tbody></table></div>}
   {visible.length>limit&&<button className="button secondary" onClick={()=>setLimit(limit+25)}>Show more events</button>}
  </Panel>
  <p className="event-help">Times refer to the event, last Intune sync or inventory observation. Source totals cover the loaded files only. Missing rows do not establish a healthy system.</p>
 </>
}

export default function Home(){
 const [snapshot,setSnapshot]=useState<Snapshot>(()=>validateSnapshot(demo));
 const [area,setArea]=useState<Area>('discovery');
 const [revision,setRevision]=useState(0);
 const rows=collect(snapshot);
 const hasInventory=!!snapshot.inventory.length, hasFindings=!!snapshot.findings.length;
 const local=localEvidence(snapshot)[0];
 function openArea(id:Area){setArea(id);setRevision(n=>n+1);navigate('Visibility')}
 function resetFilters(){setRead(false);setSearch('');setStatus('All');setSeverity('All');setTier('All');setKevOnly(false);setOnlyOverdue(false);setTarget(99);setSelected(null)}
 function startLab(){
   setSnapshot(newLab(new Date().toISOString()));resetFilters();setError('');
   setMessage('Empty lab started. Add observations or import evidence. Export before refreshing.');openArea('discovery');
 }
 const [alertsOpen,setAlertsOpen]=useState(false)
 const [read,setRead]=useState(false)
 const bell=useRef<HTMLButtonElement>(null)
 const previousScroll=useRef(0)
 function toggleAlerts(){
   if(alertsOpen){
     setAlertsOpen(false)
     requestAnimationFrame(()=>{bell.current?.focus({preventScroll:true});window.scrollTo(0,previousScroll.current)})
   }else{
     previousScroll.current=window.scrollY
     setRead(true)
     setAlertsOpen(true)
     window.scrollTo(0,0)
   }
 }
 const [active,setActive]=useState<View>('Overview');
 const [guided,setGuided]=useState(false);
 const [target,setTarget]=useState(99);
 const [severity,setSeverity]=useState('All');
 const [status,setStatus]=useState('All');
 const [search,setSearch]=useState('');
 const [tier,setTier]=useState('All');
 const [kevOnly,setKevOnly]=useState(false);
 const [onlyOverdue,setOnlyOverdue]=useState(false);
 const [selected,setSelected]=useState<Finding|null>(null);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const file=useRef<HTMLInputElement>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const current=views.indexOf(active);
 const c=coverage(snapshot.inventory,target);
 const metrics=findingMetrics(snapshot.findings,snapshot.asOf);
 const summary=exploitation.summarize(snapshot.findings);
 const deviceCount=new Set(snapshot.software?.map(x=>x.asset)).size
 const partial=!!snapshot.softwareCollection?.unreadable
 const notices:SnapshotAlert[]=[]
 if(!hasFindings)notices.push({
   category:'Coverage gap',kind:'medium',title:'No finding records supplied',
   detail:'This snapshot cannot establish whether the environment is vulnerability-free.',
   action:'Review assessment',run:()=>openArea('assessment')
 })
 const hasMatches=summary.listed>0
 notices.push({
   category:'Exploitation',kind:hasMatches?'critical':summary.open>summary.mapped?'medium':'info',
   title:summary.mapped?'Open findings with known exploitation · '+summary.listed:'Known exploitation unassessed',
   detail:summary.open?summary.mapped+' of '+summary.open+' open findings have CVE IDs. KEV '+catalogVersion+'.':
    'No open findings are available for comparison with KEV '+catalogVersion+'.',
   action:hasMatches?'Review KEV matches':'Review intelligence',
   run:()=>{if(hasMatches){viewFindings('All');setStatus('Unverified');setKevOnly(true)}else navigate('Threat intelligence')}
 })
 if(snapshot.software?.length)notices.push({
   category:'Software inventory',kind:partial?'medium':'info',
   title:snapshot.software.length+' software '+(snapshot.software.length===1?'registration':'registrations')+' across '+deviceCount+(deviceCount===1?' device':' devices'),
   detail:partial?'Partial inventory. Some registry keys could not be read.':'Review installed versions, publishers and collection sources.',
   action:'Inspect software',run:()=>navigate('Asset inventory')
 })
 if(message)notices.push({category:'Activity',kind:'good',title:message.startsWith('Snapshot imported')?'Snapshot imported locally':'Snapshot updated',
   detail:message.startsWith('Snapshot imported')?'Values reflect the supplied file. Check the original evidence before acting.':message})
 const issues=(snapshot.events??[]).filter(r=>r.outcome==='Failure'||r.outcome==='Review').length
 if(issues)notices.push({category:'Event logs',kind:'medium',title:issues+' events to review',detail:'Failure or review outcomes in this snapshot. Confirm each event in its source system.',action:'Inspect events',run:()=>navigate('Event logs')})
 const unread=read?0:notices.length
 const ranks=new Map(snapshot.findings.map(f=>[f.id,rankFinding(f,snapshot,riskSignals(f.cve))]))
 const selectedRisk=selected?ranks.get(selected.id):undefined
 const ordered=[...snapshot.findings].sort((a,b)=>compareRisk(a,b,ranks))
 const filtered=ordered.filter(f=>(tier==='All'||tier===ranks.get(f.id)!.priority)&&(!kevOnly||ranks.get(f.id)!.known)&&(severity==='All'||f.severity===severity)&&(status==='All'||(status==='Unverified'&&f.status!=='Verified')||f.status===status)&&(!onlyOverdue||isOverdue(f,snapshot.asOf))&&[f.title,f.id,f.asset,f.owner,f.cve].join(' ').toLowerCase().includes(search.toLowerCase()));
 const priority=ordered.filter(f=>f.status!=='Verified').slice(0,4);
 useEffect(()=>{if(selected&&!dialog.current?.open)dialog.current?.showModal();else if(!selected&&dialog.current?.open)dialog.current.close()},[selected]);
 function navigate(v:View){setAlertsOpen(false);setActive(v);setSelected(null);window.scrollTo(0,0)}
 function viewFindings(kind:'Critical'|'Overdue'|'All'){setSeverity(kind==='Critical'?'Critical':'All');setStatus('All');setSearch('');setTier('All');setKevOnly(false);setOnlyOverdue(kind==='Overdue');navigate('Vulnerabilities')}
 async function importFile(f:File|undefined){
  if(!f)return;setError('');
  try{if(f.size>2_000_000)throw new Error('Snapshot maximum is 2 MB.');const parsed=validateSnapshot(JSON.parse(await f.text()));if(snapshot.mode==='lab-import'&&!window.confirm('Replace the current lab snapshot? Export first to keep your observations. To combine records, open Visibility and select Append evidence.'))return;setSnapshot(parsed);resetFilters();setRevision(n=>n+1);setArea(localEvidence(parsed).length?'software':'discovery');setMessage('Snapshot imported locally. Values reflect supplied data, not independently verified telemetry.');navigate('Overview')}
  catch(e){setError(e instanceof Error?e.message:'Import failed.')}
  finally{if(file.current)file.current.value=''}
 }
 function exportSnapshot(){const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cedar-sound-snapshot.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 const labels=['Coverage and remediation','Evidence and gaps','Inventory and exclusions','Risk and remediation','Access and device management','Resilience and recovery','Accountability and handoff','Inventory and exposure','Centralized ingestion','Engineering runbooks'];
 return <div className="shell">
  <aside className="sidebar"><div className="brand"><div><strong>CEDAR SOUND</strong><small>Security operations</small></div></div>
   <div className="nav-label">WORKSPACE</div>
   <nav aria-label="Operations sections">{views.map(v=><button key={v} className={'nav-item '+(!alertsOpen&&active===v?'active':'')} aria-current={!alertsOpen&&active===v?'page':undefined} onClick={()=>navigate(v)}>{v}</button>)}</nav>
   <div className="sidebar-bottom"><div className="env-card"><div><strong>Portfolio environment</strong><small>{snapshot.mode==='simulated'?'Simulated data':'Lab data'}</small></div></div><div className="sidebar-foot">Cedar Sound engineering · v0.3</div></div>
  </aside>
  <main className="main">
   <style>{`
    .risk-refine{margin:0 0 16px;font-size:12px;color:var(--muted)}
    .risk-refine div{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:4px 0}
    .risk-refine b{min-width:62px}
    .risk-refine button{color:var(--muted);border:1px solid transparent;border-radius:6px;background:none;padding:6px 9px}
    .risk-refine button:hover{color:var(--ink);background:#192d37}
    .risk-refine button[aria-pressed=true]{background:#244346;color:#abf4d8;border-color:#38615e}
    .risk-filters{flex-wrap:wrap;margin:0 0 10px}
    .risk-filters button{flex:1 0 auto;min-height:38px}
    .risk-explanation{background:#101e27;border:1px solid var(--border);padding:14px;border-radius:8px;margin:12px 0;overflow-wrap:anywhere}
    .risk-explanation h3{margin-top:0}
    .risk-explanation p:last-child{color:var(--muted);font-size:12px;margin-bottom:0}
    .topbar .alert-bell{gap:7px;min-width:40px;min-height:38px;padding:7px 10px}
    .topbar .alert-bell[aria-pressed=true]{color:#abf4d8;border-color:#81dbbb;background:#244346}
    .alert-count{border-radius:10px;background:#81dbbb;color:#102d2b;padding:1px 6px;font-size:11px;font-weight:750}
    .alert-list{padding:0;overflow:hidden;margin:0 0 16px}
    .alert-context,.alert-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 22px}
    .alert-context{background:#10202a;padding-block:14px}
    .alert-row{border-top:1px solid var(--border)}
    .alert-row h2{font-size:16px;margin:7px 0 4px}
    .alert-row p{margin:0;color:var(--muted);font-size:13px}
    .alerts-page{max-width:1080px;overflow-wrap:anywhere}
    @media(max-width:760px){
      .topbar .top-actions{width:100%;gap:6px;align-items:center}
      .top-actions .button{white-space:normal;padding:8px;font-size:11px}
      .top-actions .alert-bell{margin-left:auto;flex-shrink:0}
      .alert-caption{display:none}
      .alert-row{flex-direction:column;align-items:flex-start;gap:12px}
      .alert-context,.alert-row{padding:14px}
    }
    @media(max-width:375px){.top-actions .button:not(.alert-bell){flex:1;min-width:0}}
   `}</style>
   <header className="topbar"><div className="crumb">Security operations <span>/</span> <strong>{alertsOpen?'Alerts':active}</strong></div><div className="top-actions"><button className="button secondary" onClick={()=>file.current?.click()}>Import snapshot</button><button className="button primary" onClick={()=>{setGuided(!guided);if(!guided)navigate('Overview')}}>{guided?'Exit walkthrough':'Start walkthrough'}</button><button ref={bell} type="button" className="button secondary alert-bell" aria-pressed={alertsOpen}
     aria-label={unread?'Alerts, '+unread+' unread':'Alerts'} onClick={toggleAlerts}>
     <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 6-2.5 8h17C20.5 15 18 15 18 9ZM10 20a2.3 2.3 0 0 0 4 0"/>
     </svg>
     <span className="alert-caption">Alerts</span>{unread>0&&<span className="alert-count">{unread}</span>}
    </button><input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>importFile(e.target.files?.[0])}/></div></header>
   <div className="content">
    <span role="status" className="sr-only">{message} {unread?unread+' unread notices in Alerts.':''}</span>
    {error&&<div role="alert" className="notice error">{error}<button onClick={()=>setError('')} aria-label="Dismiss error">×</button></div>}
    {alertsOpen&&<AlertsPage items={notices} snapshot={snapshot} back={toggleAlerts} previous={active}/>}
    <div hidden={alertsOpen}>
    <div className="page-heading"><div><p className="eyebrow">{labels[current]}</p><h1>{active==='Overview'?'Security posture':active}</h1><p className="intro">{active==='Knowledge base'?'Present verified work, repeatable procedures and operational handoffs.':active==='Event logs'?'Search collected events across the current environment. All times are UTC.':active==='Threat intelligence'?'Review advisories linked to this snapshot’s software and open findings.':active==='Overview'?'Track asset coverage, remediation risk and program readiness.':active==='Visibility'?'Review what each source reported, where evidence is missing and who can follow up.':active==='Asset inventory'?'Reconcile discovered assets and identify management gaps.':active==='Vulnerabilities'?'Assign, prioritize and validate remediation work.':active==='Identity & endpoint'?'Review endpoint evidence and identity controls.':active==='Infrastructure'?'Plan availability, recovery and operational validation.':'Establish the standards that make operations sustainable.'}</p></div><div className="snapshot-status"><Badge kind={snapshot.mode==='simulated'?'medium':'info'}>{snapshot.mode==='simulated'?'SIMULATED DATA':'USER-IMPORTED DATA'}</Badge><small>Base snapshot · {snapshot.asOf.slice(0,10)} UTC</small></div></div>
    {guided&&<section className="walkthrough"><div className="walk-head"><div><span className="walk-label">INTERVIEW WALKTHROUGH · {current+1} OF {views.length}</span><h2>{notes[current].question}</h2></div><div className="walk-progress" aria-label={'Step '+(current+1)+' of '+views.length}>{views.map((v,i)=><button key={v} aria-label={'Go to '+v} className={i===current?'current':i<current?'complete':''} onClick={()=>navigate(v)} />)}</div></div><p>{notes[current].talk}</p><div className="walk-proof"><strong>Demonstrate</strong> {notes[current].proof}</div><div className="walk-buttons"><button className="button secondary" disabled={current===0} onClick={()=>navigate(views[current-1])}>Back</button><button className="button primary" onClick={()=>current===views.length-1?setGuided(false):navigate(views[current+1])}>{current===views.length-1?'Finish walkthrough':'Next: '+views[current+1]}</button></div></section>}
    {active==='Knowledge base'&&<KnowledgeBase/>}
    {active==='Event logs'&&<EventLogs key={revision} snapshot={snapshot} update={s=>{setSnapshot(s);setRead(false)}} exportData={exportSnapshot}/>}
    {active==='Threat intelligence'&&<Intelligence key={revision} evidence={snapshot}/>}
    {active==='Visibility'&&<Visibility key={revision} area={area} setArea={setArea} update={setSnapshot} snapshot={snapshot} startLab={startLab} exportData={exportSnapshot} go={v=>navigate(v as View)}/>}
    {active==='Overview'&&<>
     <Summary rows={rows} open={openArea}/>
     {local&&<Panel title={local.subject} subtitle="Base snapshot · local software check" action={<button className="text-button" onClick={()=>openArea('software')}>Inspect evidence</button>}>
      <p className="body-text">{local.detail}</p></Panel>}
     <div className="metrics">
      <Metric label="Discovered assets" value={hasInventory?format(c.discovered):'—'} detail={hasInventory?format(c.eligible)+' eligible for management':'Inventory not collected'}/>
      <Metric label="Enrollment coverage" value={pct(c.coveragePercent)} detail={!hasInventory?'Inventory not collected':!c.eligible?'No eligible assets':format(c.additionalToTarget)+' additional to '+target+'% target'} kind="coverage"/>
      <Metric label="Critical findings" value={hasFindings?format(metrics.critical):'—'} detail={hasFindings?format(metrics.open)+' open findings total':'Findings not collected'} kind="danger"/>
      <Metric label="Overdue findings" value={hasFindings?format(metrics.overdue):'—'} detail={hasFindings?'Not verified by SLA due date':'No due dates supplied'} kind="warning"/>
     </div>
     {hasFindings&&<>
     <div className="analytics-grid">
      <Panel title="Finding activity" subtitle="Weekly opened and verified records · four weeks ending on snapshot date">
        <div className="chart-legend"><span><i style={{background:'#54d5e6'}}/> Opened</span><span><i style={{background:'#8fdb9e'}}/> Verified</span></div>
        <div className="chart-tall" aria-label="Finding activity by week"><ResponsiveContainer width="100%" height="100%"><LineChart data={activityBuckets(snapshot.findings,snapshot.asOf)} margin={{left:-18,right:15,top:8,bottom:0}}><CartesianGrid stroke="#30404c" strokeDasharray="4 4" vertical={false}/><XAxis dataKey="label" stroke="#8ca3ae" tickLine={false} fontSize={11}/><YAxis allowDecimals={false} stroke="#8ca3ae" tickLine={false} fontSize={11}/><Tooltip contentStyle={{background:'#172934',border:'1px solid #37505c',color:'#e4f2f4',borderRadius:6}}/><Line type="linear" dataKey="opened" name="Opened" stroke="#54d5e6" strokeWidth={2.5} dot={{r:3}}/><Line type="linear" dataKey="verified" name="Verified" stroke="#8fdb9e" strokeWidth={2.5} dot={{r:3}}/></LineChart></ResponsiveContainer></div>
      </Panel>
      <Panel title="Open findings by age" subtitle="Days since detection · unverified records">
        <div className="chart-legend age-legend">{[['Critical','#ff687e'],['High','#f5ab68'],['Medium','#e5cf77'],['Low','#6caee5']].map(([n,color])=><span key={n}><i style={{background:color}}/>{n}</span>)}</div>
        <div className="chart-tall" aria-label="Stacked bar chart of finding age"><ResponsiveContainer width="100%" height="100%"><BarChart data={ageBuckets(snapshot.findings,snapshot.asOf)} margin={{left:-25,right:6,top:8,bottom:0}}><CartesianGrid stroke="#30404c" strokeDasharray="4 4" vertical={false}/><XAxis dataKey="label" stroke="#8ca3ae" tickLine={false} fontSize={11}/><YAxis allowDecimals={false} stroke="#8ca3ae" tickLine={false} fontSize={11}/><Tooltip contentStyle={{background:'#172934',border:'1px solid #37505c',color:'#e4f2f4',borderRadius:6}}/><Bar dataKey="Critical" stackId="a" fill="#ff687e"/><Bar dataKey="High" stackId="a" fill="#f5ab68"/><Bar dataKey="Medium" stackId="a" fill="#e5cf77"/><Bar dataKey="Low" stackId="a" fill="#6caee5"/></BarChart></ResponsiveContainer></div>
      </Panel>
     </div>
     </>}
     <div className={hasInventory&&hasFindings?'two-col':''}>
      {hasInventory&&
      <Panel title="Enrollment coverage" subtitle="Eligible asset population" action={<button className="text-button" onClick={()=>navigate('Asset inventory')}>Open inventory</button>}>
       <div className="coverage-main"><div className="ring" style={{'--percent':(c.coveragePercent??0)+'%'} as React.CSSProperties}><div><strong>{pct(c.coveragePercent)}</strong><small>enrolled</small></div></div><div className="coverage-legend"><div><span className="legend-dot green"></span><span>Enrolled</span><b>{format(c.enrolled)}</b></div><div><span className="legend-dot muted"></span><span>Unmanaged eligible</span><b>{format(c.remaining)}</b></div><div><span className="legend-dot amber"></span><span>Excluded from eligibility</span><b>{format(c.excluded)}</b></div></div></div>
       <div className="mini-note"><strong>{target}% enrollment target</strong><span>{c.eligible?format(c.additionalToTarget)+' more assets to enroll':'No eligible population'}</span></div>
      </Panel>
      }
      {hasFindings&&
      <Panel title="Open findings by severity" subtitle="Verified findings are excluded" action={<button className="text-button" onClick={()=>viewFindings('All')}>View queue</button>}>
       <div className="severity-main"><div className="ring severity-ring" style={{background:metrics.open?'conic-gradient('+metrics.bySeverity.map((m,i)=>{const colors=['#ff687e','#f5ab68','#e5cf77','#6caee5'];const start=metrics.bySeverity.slice(0,i).reduce((a,b)=>a+b.count,0)/metrics.open*100;return colors[i]+' '+start+'% '+(start+m.count/metrics.open*100)+'%'}).join(',')+')':'#30404c'}}><div><strong>{snapshot.findings.length?metrics.open:'—'}</strong><small>open</small></div></div><div className="bars">{metrics.bySeverity.map(m=><button key={m.severity} className="bar-row" onClick={()=>{setSeverity(m.severity);setStatus('Unverified');setTier('All');setKevOnly(false);setOnlyOverdue(false);setSearch('');navigate('Vulnerabilities')}}><span>{m.severity}</span><div className="bar-track"><div className={'bar '+tone(m.severity)} style={{width:(metrics.open?m.count/metrics.open*100:0)+'%'}}></div></div><strong>{m.count}</strong></button>)}</div></div>
       <div className="mini-note"><strong>{metrics.verified} verified</strong><span>Evidence required before closure</span></div>
      </Panel>
      }
     </div>
     {hasFindings&&
     <Panel title="Priority remediation queue" subtitle="Ranked by response priority. Select a finding for the decision, evidence gaps and next action." action={<button className="text-button" onClick={()=>viewFindings('All')}>All findings</button>}><FindingTable ranks={ranks} findings={priority} asOf={snapshot.asOf} onSelect={setSelected} compact/></Panel>
     }
     {!hasInventory&&!hasFindings&&<Panel title="What’s missing?" subtitle="The loaded records cannot establish fleet enrollment or vulnerability coverage.">
     <div className="v-links"><button className="button secondary" onClick={()=>openArea('inventory')}>Review inventory</button><button className="button secondary" onClick={()=>openArea('assessment')}>Review assessment</button></div></Panel>}
    </>}
    {active==='Asset inventory'&&<>
     {!!snapshot.software?.length&&<SoftwareRegister key={revision} snapshot={snapshot} open={()=>navigate('Threat intelligence')}/>}
     {!hasInventory?<Panel title="Fleet totals not collected" subtitle="This snapshot has no reconciled asset groups. The eligible population is unknown."><button className="text-button" onClick={()=>openArea('inventory')}>Review inventory sources</button></Panel>:<>
     <div className="metrics"><Metric label="Discovered" value={format(c.discovered)} detail="Reconciled records"/><Metric label="Excluded" value={format(c.excluded)} detail={format(c.decommissioned)+' retired · '+format(c.unsupported)+' unsupported'}/><Metric label="Eligible" value={format(c.eligible)} detail="Discovered less exclusions"/><Metric label="Unmanaged eligible" value={format(c.remaining)} detail="Eligible less enrolled" kind="warning"/></div>
     {c.eligible>0&&
     <Panel title="Coverage target" subtitle="Planning calculator — test how many additional assets need enrollment."><div className="target-grid"><div><div className="big-value">{pct(c.coveragePercent)} <small>current coverage</small></div><div className="wide-progress"><div style={{width:(c.coveragePercent??0)+'%'}}></div></div><label htmlFor="target">Target: <strong>{target}%</strong></label><input id="target" type="range" min="80" max="100" value={target} onChange={e=>setTarget(+e.target.value)}/></div><div className="target-result"><span>Additional enrollments required</span><strong>{format(c.additionalToTarget)}</strong><small>Rounded up to reach target; exclusions remain visible.</small></div></div></Panel>
     }
     <Panel title="Inventory reconciliation" subtitle="Groups must be mutually exclusive; source names indicate intended reconciliation inputs."><div className="table-scroll"><table><thead><tr><th>Asset group / source</th><th>Discovered</th><th>Excluded</th><th>Eligible</th><th>Enrolled</th><th>Coverage</th></tr></thead><tbody>{snapshot.inventory.map((i,index)=>{const r=coverage([i]);return <tr key={i.name+index}><td><strong>{i.name}</strong><small>{i.source}</small></td><td>{format(r.discovered)}</td><td>{format(r.excluded)}</td><td>{format(r.eligible)}</td><td>{format(r.enrolled)}</td><td><Badge kind={r.coveragePercent===null?'neutral':r.coveragePercent>=target?'good':'medium'}>{pct(r.coveragePercent)}</Badge></td></tr>})}</tbody></table></div></Panel>
     </>}
     <Panel title="Excluded does not mean unprotected"><p className="body-text">Retired assets require verified decommissioning. Unsupported devices require separate inventory, risk ownership, segmentation and appropriate controls. Never use exclusions to inflate coverage.</p></Panel>
    </>}
    {active==='Vulnerabilities'&&<>
      {!hasFindings?<Panel title="Findings not collected" subtitle="Supply a finding register to calculate open and overdue work."><button className="text-button" onClick={()=>openArea('assessment')}>Review assessment sources</button></Panel>:<>
      <div className="metrics"><Metric label="Open findings" value={snapshot.findings.length?format(metrics.open):'—'} detail="Unverified records"/><Metric label="Critical" value={snapshot.findings.length?format(metrics.critical):'—'} detail="Open critical findings" kind="danger"/><Metric label="Overdue" value={snapshot.findings.length?format(metrics.overdue):'—'} detail="Past SLA date" kind="warning"/><Metric label="Verified" value={snapshot.findings.length?format(metrics.verified):'—'} detail="Recorded verification evidence"/></div>
      <Panel title="Remediation register" subtitle={filtered.length+' of '+snapshot.findings.length+' findings'}>
       <div className="vis-switch risk-filters" role="group" aria-label="Response priority">
        {['All','P0','P1','P2','P3','P4','Verified'].map(t=><button key={t} type="button" aria-pressed={tier===t} onClick={()=>setTier(t)}>{t} · {t==='All'?ordered.length:ordered.filter(f=>ranks.get(f.id)!.priority===t).length}</button>)}
       </div>
       <p className="body-text">Priority counts cover the full register. Provisional decisions need evidence review. Select a finding to see why it ranks here.</p>
       <div className="filters"><label className="search-label"><span className="sr-only">Search findings</span><input type="search" placeholder="Search CVE, finding, asset, owner…" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="check-label"><input type="checkbox" checked={kevOnly} onChange={e=>setKevOnly(e.target.checked)}/> Known exploited</label><label className="check-label"><input type="checkbox" checked={onlyOverdue} onChange={e=>setOnlyOverdue(e.target.checked)}/> Overdue only</label><button className="text-button" onClick={()=>{setSeverity('All');setStatus('All');setTier('All');setKevOnly(false);setOnlyOverdue(false);setSearch('')}}>Reset</button></div>
       <div className="risk-refine">
        <div role="group" aria-label="Severity filter"><b>Severity</b>
         {['All','Critical','High','Medium','Low'].map(x=><button key={x} aria-pressed={severity===x} onClick={()=>setSeverity(x)}>{x}</button>)}
        </div>
        <div role="group" aria-label="Status filter"><b>Status</b>
         {['All','Unverified','Open','In progress','Awaiting verification','Exception review','Verified'].map(x=><button key={x} aria-pressed={status===x} onClick={()=>setStatus(x)}>{x}</button>)}
        </div>
       </div>
       <FindingTable ranks={ranks} findings={filtered} asOf={snapshot.asOf} onSelect={setSelected}/>
      </Panel>
      </>}
      <Panel title="Remediation lifecycle"><div className="lifecycle">{['Discover','Prioritize','Assign','Remediate','Verify','Close'].map((s,i)=><div key={s}><b>{i+1}. {s}</b></div>)}</div><p className="body-text">An exception review does not pause the SLA in this prototype. A deployment success is not a verified closure; require rescan or other appropriate validation.</p></Panel>
    </>}
    {active==='Identity & endpoint'&&<><Panel title={snapshot.mode==='simulated'?'Identity and endpoint control design':'Identity and endpoint evidence'} subtitle={snapshot.mode==='simulated'?'Proposed controls for the simulated environment.':'Records from the base snapshot. Additional observations appear in Visibility.'} action={<button className="text-button" onClick={()=>openArea('compliance')}>Review compliance</button>}><div className="control-list">{!snapshot.identity.length&&<p className="body-text">No identity records in this snapshot.</p>}{snapshot.identity.map((r,i)=><article key={r.name+i}><div><h3>{r.name}</h3><Badge>{r.status}</Badge></div><p>{r.detail}</p></article>)}</div></Panel><div className="two-col"><Panel title="Non-Store application deployment"><ol className="steps"><li>Collect installer and vendor-supported silent command.</li><li>Package source using Intune Win32 Content Prep Tool.</li><li>Configure requirements and detection rule.</li><li>Assign to pilot devices; validate install and uninstall.</li><li>Expand deployment through change control.</li></ol></Panel><Panel title="Compromised account response"><ol className="steps"><li>Contain identity and revoke active sessions.</li><li>Preserve sign-in and audit evidence.</li><li>Investigate mailbox rules, consent and scope.</li><li>Recover credential and authentication posture.</li><li>Monitor and document follow-up actions.</li></ol></Panel></div></>}
    {active==='Infrastructure'&&<><Panel title="Infrastructure evidence" subtitle="Check the evidence history before drawing conclusions about service health."><button className="text-button" onClick={()=>openArea('resilience')}>Review infrastructure checks</button></Panel>{!!snapshot.infrastructure.length&&<Panel title="Directory resilience"  subtitle="Target design — no healthy status is implied by this diagram."><div className="architecture"><div className="arch-cloud">Entra ID <small>Future hybrid identity design</small></div><div className="arch-line"></div><div className="arch-nodes">{snapshot.infrastructure.map((r,i)=><div key={r.name+i} className="arch-node"><div><strong>{r.name}</strong><Badge>{r.status}</Badge></div><p>{r.role}</p><small>{r.address}</small></div>)}</div><p>AD domain · corp.example.test</p></div></Panel>}<div className="two-col"><Panel title="Health evidence checklist" subtitle="Planned verification, not a live scan."><div className="control-list">{!snapshot.infrastructure.length&&<p className="body-text">No system records supplied.</p>}{snapshot.infrastructure.map((r,i)=><article key={r.name+i}><h3>{r.name}</h3><ul className="steps">{r.checks.map((k,j)=><li key={k+j}>{k}</li>)}</ul></article>)}</div></Panel><Panel title="Recovery and operations"><div className="control-list"><article><h3>FSMO ownership</h3><p>Document schema, domain naming, RID, PDC emulator and infrastructure masters. Use role transfer in planned operations; seizure only in appropriate recovery.</p></article><article><h3>Backup and recovery</h3><p>Maintain protected System State backups, validate freshness, and exercise restore procedures. Define recovery objectives with stakeholders.</p></article><article><h3>Automation</h3><p>Connect an approved health collector to the snapshot contract; retain timestamp, source and validation evidence.</p></article></div></Panel></div></>}
    {active==='Program governance'&&<><div className="two-col"><Panel title="Program operating standards" subtitle="Proposed baseline; stakeholder approval required."><div className="control-list">{targets.map((d,i)=>[('P'+i+' · '+names[i]),d]).map(([s,d])=><article key={s} className="sla"><Badge kind={tone(s)}>{s}</Badge><strong>{d}</strong></article>)}</div><p className="body-text">Proposed response targets start at detection. Existing due dates remain unchanged. P0 requires immediate coordination. Approved exceptions need a named owner, expiration, evidence and compensating controls.</p></Panel><Panel title="Ownership and handoff"><div className="control-list">{[['Program owner','Maintain policy, risk register and reporting.'],['Asset owner','Approve change and verify business impact.'],['Remediation team','Implement fixes and record evidence.'],['Reviewer','Validate closure, review exceptions, coach junior engineers.']].map(([n,d])=><article key={n}><h3>{n}</h3><p>{d}</p></article>)}</div></Panel></div><Panel title="30 / 60 / 90-day implementation roadmap"><div className="roadmap">{[['Days 1–30','Baseline','Inventory reconciliation, scanner coverage, program charter, prioritized gaps.'],['Days 31–60','Operationalize','Assign owners, run remediation cycles, formalize exception review and reporting.'],['Days 61–90','Improve','Measure outcomes, verify closure, expand coverage, automate and train the team.']].map(([d,n,p])=><article key={d}><span>{d}</span><h3>{n}</h3><p>{p}</p></article>)}</div></Panel><Panel title="Release and evidence"><p className="body-text">Export the current snapshot for review. This app stores no tenant credentials, does not connect to a scanner, and does not make infrastructure changes. Verify imported records against their original evidence before using them for decisions.</p><button className="button secondary" onClick={exportSnapshot}>Export snapshot JSON</button><button className="button secondary reset-demo" onClick={()=>{if(snapshot.mode==='lab-import'&&!window.confirm('Restore the demo and discard the current lab view? Export the lab first to keep it.'))return;resetFilters();setSnapshot(validateSnapshot(demo));setMessage('Restored simulated demo data.');setError('');setTarget(99)}}>Restore demo data</button></Panel></>}
    </div>
    <footer><span>Cedar Sound · Engineering portfolio</span><span>Local snapshots · no live tenant connection</span></footer>
   </div>
  </main>
  <dialog ref={dialog} onClose={()=>setSelected(null)} onClick={e=>{if(e.target===dialog.current)setSelected(null)}} aria-labelledby="finding-title"><div className="dialog-inner">{selected&&<><div className="dialog-top"><span className="eyebrow">{selected.id} · {selected.asset}</span><button className="icon-button" aria-label="Close finding" onClick={()=>setSelected(null)}>×</button></div><h2 id="finding-title">{selected.title}</h2><div className="detail-badges"><Badge kind={tone(selected.severity)}>{selected.severity}</Badge><Badge kind={tone(selected.status)}>{selected.status}</Badge>{isOverdue(selected,snapshot.asOf)&&<Badge kind="critical">SLA overdue</Badge>}</div>{selectedRisk&&<RiskDetails finding={selected} decision={selectedRisk}/>}<dl><div><dt>CVE</dt><dd>{selected.cve??'Unmapped'}</dd></div><div><dt>Known exploited in the wild</dt><dd>{selectedRisk?.practice?(selectedRisk.known?'Yes · Simulated':'Unknown · Simulated'):exploitation.lookup(selected.cve).knownExploited+' · KEV '+exploitation.lookup(selected.cve).kev}</dd></div><div><dt>Ransomware use</dt><dd>{selectedRisk?.practice?(selectedRisk.signals.ransomware?'Known · Simulated':'Unknown · Simulated'):exploitation.lookup(selected.cve).ransomware}</dd></div><div><dt>Ongoing exploitation</dt><dd>Unknown</dd></div><div><dt>Owner</dt><dd>{selected.owner}</dd></div><div><dt>Exposure</dt><dd>{selected.exposure}</dd></div><div><dt>Detected</dt><dd>{selected.detected}</dd></div><div><dt>Due</dt><dd>{selected.due}</dd></div></dl><h3>Remediation plan</h3><p>{selected.action}</p><h3>Verification criteria</h3><p>{selected.verification}</p><h3>Recorded evidence</h3><p>{selected.evidence}</p><p className="dialog-note">{snapshot.mode==='simulated'?'Simulated finding; not a real scanner result.':'Imported evidence statement; validate against the source.'}</p></>}</div></dialog>
 </div>
}
