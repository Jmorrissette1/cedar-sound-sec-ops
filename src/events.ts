import type {Snapshot} from './model.ts'
export const sources=['Windows','Directory','DC health','Entra','Intune','Software'] as const
export const outcomes=['Success','Failure','Review','Observed'] as const
export type LogEvent={collectedAt?:string;source:typeof sources[number];asset:string;id:string;at:string;outcome:typeof outcomes[number];detail:string}
const text=(v:unknown,n:number)=>typeof v==='string'&&!!v.trim()&&v.length<=n&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(v)
function utc(v:unknown){
 if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(v)||!Number.isFinite(Date.parse(v)))return false
 return new Date(v).toISOString().slice(0,19)===v.slice(0,19)
}
export function validateEvents(input:unknown,notes:unknown){
 if(notes!==undefined&&(!Array.isArray(notes)||notes.length>100||notes.some(x=>!text(x,300))))throw Error('Invalid event notes.')
 if(input===undefined)return
 if(!Array.isArray(input)||input.length>5000)throw Error('Supply at most 5,000 events.')
 for(const [i,r] of input.entries()){
  if(!r||(r.collectedAt!==undefined&&!utc(r.collectedAt))||!sources.includes(r.source)||!outcomes.includes(r.outcome)||!utc(r.at)||!text(r.asset,256)||!text(r.id,512)||!text(r.detail,1000)||
   Object.keys(r).some(k=>!['source','outcome','at','collectedAt','asset','id','detail'].includes(k)))throw Error('Invalid event '+(i+1)+'. Check source, UTC time, asset, ID, outcome and detail.')
 }
}
function key(r:LogEvent){return JSON.stringify([r.source,r.asset,r.id,Date.parse(r.at)])}
function distinct(rows:LogEvent[]){
 const map=new Map<string,LogEvent>()
 for(const r of rows){
  const id=key(r),old=map.get(id)
  if(old&&(old.outcome!==r.outcome||old.detail!==r.detail))throw Error('Conflicting event content for '+r.source+' / '+r.id+'. Check the original files.')
  map.set(id,r)
 }
 return [...map.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.id.localeCompare(b.id))
}
export function timeline(s:Snapshot){
 const software:LogEvent[]=(s.software??[]).map(r=>({
  source:'Software',asset:r.asset,id:[r.vendor,r.product,r.version,r.architecture,r.source,r.displayName,r.displayVersion].join(' | '),
  at:new Date(s.asOf).toISOString(),outcome:'Observed',detail:[r.displayName||r.product,r.displayVersion||r.version,r.source].join(' · ')
 }))
 const all=[...(s.events??[]),...software]
 validateEvents(all,s.eventNotes)
 return distinct(all).map(r=>({...r,collectedAt:r.collectedAt??new Date(s.asOf).toISOString()}))
}
export function mergeEvents(base:Snapshot,files:Snapshot[]){
 if(!files.length)throw Error('Select a file.')
 const initial=timeline(base)
 const additions:LogEvent[]=[]
 const notes=new Set(base.eventNotes??[])
 for(const batch of files){
  if(batch.mode!==base.mode)throw Error('Lab and simulated data must stay separate. Start with Import snapshot in the correct mode.')
  const rows=timeline(batch)
  if(!rows.length)throw Error('No event or software records in one of the selected files.')
  additions.push(...rows)
  for(const n of batch.eventNotes??[])notes.add(n)
  if(batch.softwareCollection?.unreadable)notes.add('Partial software inventory. Some registry keys were unreadable.')
 }
 const previous=new Set(initial.map(key))
 const added=distinct([...initial,...additions]).filter(r=>!previous.has(key(r)))
 const next={...base,events:[...(base.events??[]),...added],eventNotes:[...notes]}
 validateEvents(next.events,next.eventNotes)
 if(initial.length+added.length>5000||new TextEncoder().encode(JSON.stringify(next,null,2)).length>2_000_000)
   throw Error('Combined snapshot exceeds 5,000 events or 2 MB. Use smaller batches.')
 return {next,added:added.length,duplicates:additions.length-added.length}
}
