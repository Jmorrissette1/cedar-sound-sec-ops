'use client';
import {useRef,useState} from 'react';
import {areas,feeds,signals,collect,addEvidence,appendLab,localEvidence,type Area,type Source,type Signal,type Evidence} from '../src/visibility';
import {validateSnapshot,type Snapshot} from '../src/model';

const feedIds=Object.keys(feeds) as Source[];
const stamp=(d:string)=>new Date(d).toISOString().slice(0,16).replace('T',' ')+' UTC';
const color=(list:Evidence[])=>list.length===0?'missing':list.some(x=>x.status==='Action needed')?'attention':list.some(x=>x.status==='Unconfirmed')?'uncertain':'seen';
const latest=(list:Evidence[])=>list.length?stamp(list[0].observedAt):'No timestamp';
const viewByArea:Record<Area,string>={discovery:'Asset inventory',inventory:'Asset inventory',compliance:'Identity & endpoint',software:'Identity & endpoint',risk:'Vulnerabilities',assessment:'Vulnerabilities',verification:'Vulnerabilities',remediation:'Vulnerabilities',reporting:'Overview',governance:'Program governance',resilience:'Infrastructure'};
type LinkTo=(area:Area)=>void;
export function Summary({rows,open}:{rows:Evidence[];open:LinkTo}){
 const count=areas.filter(a=>rows.some(r=>r.area===a.id)).length;
 const first=areas.find(a=>!rows.some(r=>r.area===a.id))?.id??'discovery';
 return <section className="vis-strip">
   <div className="vis-head"><div><h2>Visibility <span>{count} of {areas.length} areas with evidence</span></h2></div>
    <button className="text-button" onClick={()=>open(first)}>Review {areas.length-count||''} {count===areas.length?'areas':areas.length-count===1?'gap':'gaps'}</button></div>
   <div className="vis-map">{areas.map(a=>{
    const items=rows.filter(r=>r.area===a.id);
    return <button key={a.id} className={color(items)} onClick={()=>open(a.id)} title={a.name+' · '+(items.length?latest(items):'Not collected')}>
      <i/><span>{a.short}</span><small>{items.length?items.length+' record'+(items.length===1?'':'s'):'Missing'}</small></button>
   })}</div>
 </section>
}

function RecordList({records}:{records:Evidence[]}){
 const [limit,setLimit]=useState(6);
 const [search,setSearch]=useState('');
 const list=records.filter(r=>[r.subject,r.detail,r.status,feeds[r.source]].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 return <>
 {records.length>3&&<input className="vis-search" type="search" aria-label="Search evidence" placeholder="Search evidence…" value={search} onChange={e=>{setSearch(e.target.value);setLimit(6)}}/>}
 {list.length===0&&<p className="body-text">No matching records.</p>}
 {list.slice(0,limit).map((r,i)=><article className="v-record" key={i}>
   <div className="vis-head"><span className="v-source">{feeds[r.source]}</span><small>{stamp(r.observedAt)}</small></div>
   <div className="vis-head"><h3>{r.subject}</h3><span className={'badge '+(r.status==='Action needed'?'high':r.status==='Verified'?'good':r.status==='Unconfirmed'?'medium':'info')}>{r.status}</span></div>
   <p>{r.detail}</p>
 </article>)}
 {limit<list.length&&<button className="text-button" onClick={()=>setLimit(limit+8)}>Show more records ({list.length-limit})</button>}
 </>
}

export function Visibility({snapshot,area,setArea,update,exportData,go,startLab}:{
 snapshot:Snapshot;area:Area;setArea:LinkTo;update:(s:Snapshot)=>void;exportData:()=>void;go:(v:string)=>void;startLab:()=>void
}){
 const [tab,setTab]=useState<'program'|'sources'>('program');
 const [feed,setFeed]=useState<Source>('ad');
 const [gap,setGap]=useState(false);
 const [feedback,setFeedback]=useState('');
 const [problem,setProblem]=useState('');
 const [draft,setDraft]=useState<Area>(area);
 const dialog=useRef<HTMLDialogElement>(null);
 const input=useRef<HTMLInputElement>(null);
 const rows=collect(snapshot);
 const lab=snapshot.mode==='lab-import';
 const bySource=tab==='sources';
 const groups=bySource?feedIds.map(id=>({id,name:feeds[id],list:rows.filter(r=>r.source===id)})):areas.map(a=>({id:a.id,name:a.name,list:rows.filter(r=>r.area===a.id)}));
 const missing=groups.filter(g=>g.list.length===0);
 const shown=gap?missing:groups;
 const current=shown.find(g=>g.id===(bySource?feed:area))??shown[0];
 const topic=areas.find(a=>a.id===current?.id)??areas[0];
 const related=areas.filter(a=>a.sources.some(id=>id===current?.id)||rows.some(r=>r.source===current?.id&&r.area===a.id));
 function showArea(id:Area){setArea(id);setTab('program');setGap(false)}
 function showSource(id:Source){setFeed(id);setTab('sources');setGap(false)}
 function openForm(){
   setDraft(bySource?related[0]?.id??area:topic.id);
   setProblem('');dialog.current?.showModal();
 }
 function save(e:React.FormEvent<HTMLFormElement>){
   e.preventDefault();
   const f=new FormData(e.currentTarget);
   try{
    const item:Evidence={area:draft,source:f.get('source') as Source,subject:String(f.get('subject')).trim(),detail:String(f.get('detail')).trim(),status:f.get('status') as Signal,observedAt:new Date(String(f.get('when'))+'Z').toISOString()};
    const next=addEvidence(snapshot,[item]);update(next);showArea(item.area);
    setFeedback((next.evidence?.length===snapshot.evidence?.length?'Duplicate skipped.':'Observation recorded in this tab.')+' Export the combined snapshot to keep it.');
    dialog.current?.close();e.currentTarget.reset();
   }catch(error){setProblem((error as Error).message)}
 }
 async function append(f:File|undefined){
  if(!f)return;
  try{
   if(f.size>2000000)throw Error('File exceeds 2 MB.');
   const incoming=validateSnapshot(JSON.parse(await f.text()));
   const next=appendLab(snapshot,incoming);
   update(next);showArea(incoming.evidence?.[0]?.area??localEvidence(incoming)[0]?.area??'software');
   setFeedback(((next.evidence?.length??0)-(snapshot.evidence?.length??0))+' new records added. Exact repeats skipped. Export to save this workspace.');
  }catch(error){setFeedback('Could not add evidence. '+(error as Error).message)}
  finally{if(input.current)input.current.value=''}
 }
 return <>
 <div className="vis-tools">
  <div className="vis-switch">{(['program','sources'] as const).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setGap(false)}}>{t==='program'?'Program areas':'Data sources'}</button>)}</div>
  <div className="vis-actions">
   {lab?<><button className="button secondary" onClick={()=>input.current?.click()}>Append evidence</button><input hidden ref={input} type="file" accept=".json" onChange={e=>append(e.target.files?.[0])}/>
   <button className="button primary" onClick={openForm}>Add observation</button></>:<button className="button primary" onClick={startLab}>Start empty lab</button>}
   <button className="button secondary" onClick={exportData}>Export JSON</button>
  </div>
 </div>
 {feedback&&<div className="notice" role="status">{feedback}<button aria-label="Clear" onClick={()=>setFeedback('')}>×</button></div>}
 <div className="vis-layout">
  <section className="v-menu">
    <div className="v-group-info"><div><b>{groups.length-missing.length} <span>/ {groups.length}</span></b> with records</div>
     <button aria-pressed={gap} className="text-button" onClick={()=>setGap(!gap)}>{gap?'Show all':missing.length+(missing.length===1?' gap':' gaps')}</button>
    </div>
    <div className="v-key"><span>Recorded</span><span>Action needed</span><span>Unconfirmed</span><span>Missing</span></div>
    {shown.map(g=><button key={g.id} className={'v-pick '+color(g.list)} aria-pressed={g.id===current?.id}
      onClick={()=>bySource?setFeed(g.id as Source):setArea(g.id as Area)}>
     <i/><span>{g.name}</span><small>{g.list.length||'—'}</small></button>)}
    {!shown.length&&<p className="body-text">All areas have records.</p>}
  </section>
  <div className="v-content">
  {current&&<section className="panel v-detail">
   <div className="vis-head"><span className="v-kicker">{bySource?'SOURCE REVIEW':'PROGRAM AREA'}</span><span className={'badge '+(current.list.length?'info':'medium')}>{current.list.length?(lab?'Lab evidence':'Simulated'):'Not collected'}</span></div>
   <h2>{current.name}</h2>
   <p className="v-question">{bySource?'Which program areas rely on this source?':topic.question}</p>
   <div className="v-stats"><div><small>Records</small><strong>{current.list.length||'—'}</strong></div><div><small>Latest evidence</small><strong>{current.list.length?latest(current.list):'Not collected'}</strong></div>
    <div><small>{bySource?'Areas represented':'Suggested owner'}</small><strong>{bySource?new Set(current.list.map(r=>r.area)).size:topic.owner}</strong></div>
   </div>
   <h3>{bySource?'Related areas':'Relevant sources'}</h3>
   <div className="v-links">{bySource?related.map(a=><button className="button secondary" key={a.id} onClick={()=>showArea(a.id)}>{a.name}</button>):[...new Set<Source>([...topic.sources,...current.list.map(r=>r.source)])].map(id=><button className="button secondary" key={id} onClick={()=>showSource(id)}>{feeds[id]}</button>)}</div>
   {!bySource&&<div className="v-next"><h3>Next check</h3><p>{topic.next}</p><button className="text-button" onClick={()=>go(viewByArea[topic.id])}>Open {viewByArea[topic.id]}</button></div>}
   <div className="vis-head"><h3>Evidence history</h3><small>Newest first</small></div>
   {current.list.length?<RecordList key={current.id} records={current.list}/>:<p className="v-empty">No observations for {current.name}. {lab?'Add a dated observation or append an evidence file.':'Start a lab or import a snapshot to capture your own observations.'}</p>}
  </section>}
  <p className="v-foot">Counts describe records, not unique devices or control effectiveness. Times use supplied observations or the base snapshot time for legacy records. Sources are file and manual inputs. No live polling.</p>
  </div>
 </div>
 <dialog ref={dialog} className="v-dialog" aria-label="Add lab observation">
 <form onSubmit={save} className="dialog-inner">
 <div className="vis-head"><h2>Add lab observation</h2><button type="button" aria-label="Close" className="icon-button" onClick={()=>dialog.current?.close()}>×</button></div>
 <p>Use a device alias and omit sensitive details. This adds evidence to Visibility. Fleet totals still come from the base snapshot.</p>
 <label>Program area<select value={draft} onChange={e=>setDraft(e.target.value as Area)}>{areas.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 <label>Source<select key={draft+tab+current?.id} name="source" defaultValue={bySource?current?.id:areas.find(a=>a.id===draft)?.sources[0]}>{feedIds.map(id=><option key={id} value={id}>{feeds[id]}</option>)}</select></label>
 <label>Subject<input name="subject" maxLength={160} placeholder="Device alias · policy or product" required/></label>
 <label>Observation time in UTC<input type="datetime-local" name="when" required/></label>
 <label>Result<select name="status">{signals.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Evidence<textarea name="detail" placeholder="What did you check? What was the result?" required maxLength={3000} rows={3}/></label>
 {problem&&<p role="alert">{problem}</p>}
 <button type="submit" className="button primary">Save observation</button>
 </form></dialog>
 </>
}
