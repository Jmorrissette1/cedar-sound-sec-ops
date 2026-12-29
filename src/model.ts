import {validateEvents,timeline,type LogEvent} from './events.ts'
import type {Context} from './risk.ts'
import {validateEvidence,type Evidence} from './visibility.ts';
export const severities = ['Critical','High','Medium','Low'] as const;
export const statuses = ['Open','In progress','Awaiting verification','Exception review','Verified'] as const;
export type Severity = typeof severities[number];
export type Status = typeof statuses[number];
export type Inventory = {name:string;source:string;discovered:number;decommissioned:number;unsupported:number;enrolled:number};
export type Finding = {id:string;risk?:Context;cve?:string;title:string;asset:string;severity:Severity;exposure:string;owner:string;detected:string;due:string;status:Status;verifiedOn?:string;action:string;verification:string;evidence:string};
export type Installation={displayName?:string;displayVersion?:string;architecture?:string;installDate?:string|null;publisher?:string;asset:string;vendor:string;product:string;version:string;source:string}
export type Snapshot={schemaVersion:1;events?:LogEvent[];eventNotes?:string[];software?:Installation[];softwareCollection?:{scope:string;unreadable:number;unnamed:number};evidence?:Evidence[];environment:string;mode:'simulated'|'lab-import';asOf:string;inventory:Inventory[];findings:Finding[];identity:{name:string;status:string;detail:string}[];infrastructure:{name:string;role:string;address:string;status:string;checks:string[]}[]};
const date = (v:unknown):v is string => typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const record = (v:unknown):v is Record<string,unknown> => v!==null && typeof v==='object' && !Array.isArray(v);
const fields=(v:Record<string,unknown>, keys:string[])=>keys.every(k=>typeof v[k]==='string' && (v[k] as string).trim().length>0);
export function coverage(rows:Inventory[], target=99) {
  if(!Number.isFinite(target)||target<0||target>100) throw new Error('Target must be between 0 and 100.');
  let discovered=0,decommissioned=0,unsupported=0,enrolled=0;
  for(const row of rows){
    const nums=[row.discovered,row.decommissioned,row.unsupported,row.enrolled];
    if(nums.some(n=>!Number.isSafeInteger(n)||n<0)) throw new Error('Inventory counts must be non-negative whole numbers.');
    if(row.decommissioned+row.unsupported+row.enrolled>row.discovered) throw new Error('Exclusions and enrollment exceed discovered assets: '+row.name);
    discovered+=row.discovered;decommissioned+=row.decommissioned;unsupported+=row.unsupported;enrolled+=row.enrolled;
    if(![discovered,decommissioned,unsupported,enrolled].every(Number.isSafeInteger)) throw new Error('Total inventory exceeds safe integer range.');
  }
  const excluded=decommissioned+unsupported,eligible=discovered-excluded,remaining=eligible-enrolled;
  return {discovered,decommissioned,unsupported,excluded,eligible,enrolled,remaining,coveragePercent:eligible?enrolled/eligible*100:null,additionalToTarget:Math.max(0,Math.ceil(eligible*(target/100))-enrolled)};
}
export function isOverdue(f:Finding,asOf:string) {return f.status!=='Verified' && f.due < asOf.slice(0,10);}
export function findingMetrics(list:Finding[],asOf:string) {
  const open=list.filter(f=>f.status!=='Verified');
  return {open:open.length,critical:open.filter(f=>f.severity==='Critical').length,overdue:open.filter(f=>isOverdue(f,asOf)).length,verified:list.length-open.length,bySeverity:severities.map(severity=>({severity,count:open.filter(f=>f.severity===severity).length}))};
}
export function validateSnapshot(input:unknown):Snapshot {
  if(!record(input)||input.schemaVersion!==1||!fields(input,['environment','mode','asOf'])||!['simulated','lab-import'].includes(input.mode as string)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(input.asOf as string)||!date((input.asOf as string).slice(0,10))||isNaN(Date.parse(input.asOf as string))) throw new Error('Unsupported snapshot schema, mode or UTC timestamp.');
  if(!Array.isArray(input.inventory)||!Array.isArray(input.findings)||!Array.isArray(input.identity)||!Array.isArray(input.infrastructure)) throw new Error('Snapshot must contain inventory, findings, identity and infrastructure arrays.');
  if(!input.inventory.every(r=>record(r)&&fields(r,['name','source'])&&['discovered','decommissioned','unsupported','enrolled'].every(k=>typeof r[k]==='number'))) throw new Error('Invalid inventory row.');
  if(!input.findings.every(f=>record(f)&&fields(f,['id','title','asset','severity','exposure','owner','action','verification','evidence','status'])&&severities.includes(f.severity as Severity)&&statuses.includes(f.status as Status)&&date(f.detected)&&f.detected<=(input.asOf as string).slice(0,10)&&date(f.due)&&f.due>=f.detected&&(f.verifiedOn===undefined||(f.status==='Verified'&&date(f.verifiedOn)&&f.verifiedOn>=f.detected&&f.verifiedOn<=(input.asOf as string).slice(0,10))))) throw new Error('Invalid finding record.');
  if(input.findings.some(f=>f.cve!==undefined&&(typeof f.cve!=='string'||!/^CVE-\d{4}-\d{4,}$/i.test(f.cve)))) throw Error('Use a single CVE identifier per finding or omit the cve field.');
  for(const {risk:r,cve} of input.findings){
    if(r===undefined)continue
    const oneOf=(v:unknown,allowed:string[])=>v===undefined||typeof v==='string'&&allowed.includes(v)
    if(!record(r)||!oneOf(r.applicability,['Confirmed','Pending'])||!oneOf(r.criticality,['Critical','High','Standard'])||
      !oneOf(r.sensitivity,['Sensitive','Standard'])||!oneOf(r.control,['None','Installed','Verified'])||
      !oneOf(r.patch,['Available','Unavailable'])||(r.reachable!==undefined&&typeof r.reachable!=='boolean')||
      (r.evidence!==undefined&&typeof r.evidence!=='string')||(r.validThrough!==undefined&&!date(r.validThrough)))
      throw Error('Invalid risk context. Check the finding and control fields.')
    const example=r.simulated
    if(example!==undefined){
      if(input.mode!=='simulated'||cve||!record(example))throw Error('Practice signals require a simulated snapshot and no CVE link.')
      for(const field of ['exploited','ransomware'])if(example[field]!==undefined&&typeof example[field]!=='boolean')throw Error('Invalid practice indicator.')
      for(const field of ['cvss','epss']){
        const n=example[field]
        if(n!==undefined&&(typeof n!=='number'||!Number.isFinite(n)||n<0||n>(field==='cvss'?10:1)))throw Error('Invalid practice score.')
      }
    }
  }
  if(new Set(input.findings.map(f=>f.id)).size!==input.findings.length) throw new Error('Duplicate finding IDs.');
  if(!input.identity.every(r=>record(r)&&fields(r,['name','status','detail']))) throw new Error('Invalid identity row.');
  if(!input.infrastructure.every(r=>record(r)&&fields(r,['name','role','address','status'])&&Array.isArray(r.checks)&&r.checks.every(c=>typeof c==='string'))) throw new Error('Invalid infrastructure row.');
  if(input.software!==undefined&&(!Array.isArray(input.software)||input.software.length>1500||
    !input.software.every(r=>record(r)&&fields(r,['asset','vendor','product','version','source']))))
    throw Error('Supply up to 1,500 software records with an asset, vendor, product, version and source.')
  if(Array.isArray(input.software)&&input.software.some(r=>
    ['displayName','displayVersion','architecture','publisher'].some(key=>r[key]!==undefined&&typeof r[key]!=='string')||
    (r.installDate!=null&&!date(r.installDate))))throw Error('Invalid software metadata or installation date.')
  const meta=input.softwareCollection
  if(meta!==undefined&&(!record(meta)||!fields(meta,['scope'])||!Array.isArray(input.software)||
   ![meta.unreadable,meta.unnamed].every(n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)))
    throw Error('Invalid software collection summary.')
  if (input.evidence!==undefined)validateEvidence(input.evidence);
  coverage(input.inventory as Inventory[]);
  validateEvents(input.events,input.eventNotes)
  const snapshot=input as unknown as Snapshot
  if(snapshot.events||snapshot.software)timeline(snapshot)
  return snapshot;
}

export function ageBuckets(findings:Finding[], asOf:string){
 const t=Date.parse(asOf.slice(0,10)+'T00:00:00Z');
 const groups=[{label:'0–7d',max:7},{label:'8–30d',max:30},{label:'31–90d',max:90},{label:'91+d',max:Infinity}].map(g=>({...g,Critical:0,High:0,Medium:0,Low:0}));
 for(const f of findings){if(f.status==='Verified')continue;const age=(t-Date.parse(f.detected+'T00:00:00Z'))/86400000;if(age<0)continue;const group=groups.find(g=>age<=g.max);if(group)group[f.severity]++;}
 return groups.map(({max,...g})=>g);
}
export function activityBuckets(findings:Finding[],asOf:string){
 const day=86400000,t=Date.parse(asOf.slice(0,10)+'T00:00:00Z');
 return [3,2,1,0].map(i=>{
  const end=t-i*7*day,start=end-6*day;
  const date=(n:number)=>new Date(n).toISOString().slice(0,10);
  const inWindow=(d:string|undefined)=>d!==undefined&&d>=date(start)&&d<=date(end);
  return {label:date(end).slice(5).replace('-','/'),opened:findings.filter(f=>inWindow(f.detected)).length,verified:findings.filter(f=>f.status==='Verified'&&inWindow(f.verifiedOn)).length};
 });
}
