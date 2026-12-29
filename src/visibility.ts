import type {Snapshot} from './model.ts';

export const feeds = {
  ad:'Active Directory', entra:'Microsoft Entra ID', graph:'Microsoft Graph', intune:'Microsoft Intune',
  azure:'Azure resources', powershell:'PowerShell', scanner:'Vulnerability scanner',
  defender:'Microsoft Defender', updates:'Windows Update', cvss:'CVSS', epss:'EPSS', kev:'CISA KEV',
  register:'Asset register', queue:'Finding register', review:'Program review', infrastructure:'Infrastructure checks'
} as const;
export type Source=keyof typeof feeds;
export const areas = [
 {id:'discovery',name:'Asset discovery',short:'Discovery',question:'Which devices and workloads exist?',sources:['ad','entra','azure','intune'],next:'Compare directory, cloud and managed device exports. Check duplicate names against stable identifiers before counting devices.',owner:'Infrastructure'},
 {id:'inventory',name:'Asset inventory',short:'Inventory',question:'Which assets are eligible and managed?',sources:['register','graph','intune','ad'],next:'Reconcile unique assets. Record legitimate exclusions and assign an owner to every enrollment gap.',owner:'Endpoint engineering'},
 {id:'compliance',name:'Configuration compliance',short:'Compliance',question:'Which controls actually ran?',sources:['intune','entra','defender'],next:'Open the device compliance policy results. Capture the setting, assigned scope and last check-in. Review Conditional Access separately.',owner:'Endpoint engineering'},
 {id:'software',name:'Software inventory',short:'Software',question:'Which product and version are present?',sources:['powershell','intune','defender'],next:'Compare product code, version and file presence. Keep a local install separate from proof of managed deployment.',owner:'Endpoint engineering'},
 {id:'assessment',name:'Vulnerability assessment',short:'Assessment',question:'Where is a vulnerable version or insecure configuration present?',sources:['scanner','defender','queue'],next:'Check scan scope, authentication and time. Link affected devices to the applicable advisory. Missing findings cannot establish a clean scan.',owner:'Security operations'},
 {id:'risk',name:'Risk prioritization',short:'Priority',question:'What needs attention first?',sources:['cvss','epss','kev','queue'],next:'Combine severity (CVSS), exploitation probability (EPSS) and known exploitation (KEV) with reachability and business impact. Investigate local compromise separately.',owner:'Security lead'},
 {id:'remediation',name:'Remediation',short:'Remediation',question:'Who owns the fix and when is it due?',sources:['updates','intune','powershell','queue'],next:'Assign a responsible team and deadline. Pilot the change, prepare rollback and track failures. Keep the finding open until verified.',owner:'Remediation team'},
 {id:'verification',name:'Verification',short:'Verification',question:'Did the fix work on the endpoint?',sources:['scanner','defender','powershell','intune','queue'],next:'Compare a fresh rescan or endpoint check to the original finding. Record failures, retest time and evidence before closure.',owner:'Security reviewer'},
 {id:'reporting',name:'Reporting',short:'Reporting',question:'Which conclusions are supported by current evidence?',sources:['review','graph','register','queue'],next:'Report coverage, overdue work and data gaps together. Preserve the scope and timestamp behind each number.',owner:'Program owner'},
 {id:'governance',name:'Governance',short:'Governance',question:'Who accepts risk and reviews exceptions?',sources:['review','queue','entra'],next:'Document policy targets, authorized approver, safeguards, exception expiry and next review. Route overdue decisions to the accountable owner.',owner:'Risk owner'},
 {id:'resilience',name:'Infrastructure health',short:'Resilience',question:'Can critical services recover?',sources:['infrastructure','ad','azure','powershell'],next:'Collect DNS, replication, backup age and restore-test evidence. Verify recovery before declaring readiness.',owner:'Infrastructure'}
] as const;
export type Area=typeof areas[number]['id'];
export const signals=['Observed','Action needed','Verified','Unconfirmed'] as const;
export type Signal=typeof signals[number];
export type Evidence={area:Area;source:Source;subject:string;status:Signal;detail:string;observedAt:string};
const nonempty=(v:unknown,n:number)=>typeof v==='string' && !!v.trim() && v.length<=n;
export function validateEvidence(input:unknown) {
 if (!Array.isArray(input)||input.length>1500) throw Error('Supply no more than 1,500 evidence records.');
 for(const e of input){
  if(!e || !areas.some(a=>a.id===e.area) || typeof e.source!=='string'|| !Object.hasOwn(feeds,e.source)
   || !signals.includes(e.status)||!nonempty(e.subject,160)||!nonempty(e.detail,3000)
   ||typeof e.observedAt!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(e.observedAt)
   ||!Number.isFinite(Date.parse(e.observedAt))||new Date(e.observedAt).toISOString().slice(0,19)!==e.observedAt.slice(0,19))
   throw Error('Check the area, source, status, subject, detail and UTC time of every evidence record.');
 }
}
export function unique(rows:Evidence[]){
 const byKey=new Map<string,Evidence>();
 for(const r of rows) byKey.set(JSON.stringify([r.area,r.source,r.subject,r.status,r.detail,Date.parse(r.observedAt)]),r);
 return [...byKey.values()].sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt));
}
// Version 1 stores the local software collector in two identity cards.
export function localEvidence(s:Snapshot):Evidence[]{
 const [one,two]=s.identity;
 if(!one || !/7-zip/i.test(one.name)|| !/local (check|software)|WS02/i.test(one.name+' '+s.environment))return [];
 const details=two&&/7-zip|MSI detection/i.test(two.name)?' '+two.status+' · '+two.detail:'';
 return [{area:'software',source:'powershell',subject:one.name,observedAt:s.asOf,
 status:one.status==='Target detected'?'Observed':'Unconfirmed',detail:(one.status+' · '+one.detail+details).slice(0,3000)}];
}
export function collect(s:Snapshot):Evidence[]{
 const rows:Evidence[]=[...(s.evidence??[]),...localEvidence(s)];
 function add(area:Area,source:Source,subject:string,detail:string,status:Signal='Observed'){
  rows.push({area,source,subject,detail,status,observedAt:s.asOf});
 }
 if(s.software?.length){
  const count=new Set(s.software.map(row=>row.asset)).size
  add('software',s.softwareCollection?'powershell':'register','Software registrations',
   s.software.length+' registrations across '+count+' device(s). Inspect Asset inventory for versions and sources. '+(s.softwareCollection?.unreadable||0)+' reported unreadable keys.',
   s.softwareCollection?.unreadable?'Action needed':'Observed')
 }
 for (const i of s.inventory) add('inventory','register',i.name,i.source+' · '+i.discovered+' discovered · '+i.enrolled+' enrolled');
 if(s.findings.length){
  const open=s.findings.filter(f=>f.status!=='Verified');
  add('assessment','queue','Finding records',s.findings.length+' supplied. Scan coverage and time require separate evidence.');
  add('risk','queue','Severity and exposure',open.filter(f=>f.severity==='Critical').length+' open critical findings. Compare with asset exposure and threat intelligence.');
  if(open.length) add('remediation','queue','Assigned remediation',open.length+' unverified findings. Review owner and due date in Vulnerabilities.','Action needed');
  for(const f of s.findings.filter(f=>f.status==='Verified')) add('verification','queue',f.id+' · '+f.asset,f.evidence+' · '+(f.verifiedOn||'No verification date supplied'),'Verified');
  if(open.some(f=>f.status==='Exception review'))add('governance','queue','Exception review','A review is pending. Check risk ownership and expiry.','Action needed');
 }
 if(s.inventory.length||s.findings.length) add('reporting',s.inventory.length?'register':'queue','Snapshot scope',[s.inventory.length?'Inventory totals':'',s.findings.length?'Finding records':''].filter(Boolean).join(' · ')+' provided. See Overview for the report.');
 for(const i of s.infrastructure)if(!/design|planned|proposed/i.test(i.status))add('resilience','infrastructure',i.name,i.status+' · '+i.checks.join(' · '),'Unconfirmed');
 return unique(rows);
}
export function addEvidence(s:Snapshot,records:Evidence[]):Snapshot{
 if(s.mode!=='lab-import')throw Error('Switch to a lab snapshot before adding observations.');
 const clean=unique([...(s.evidence??[]),...records]);
 validateEvidence(clean);
 const next={...s,evidence:clean};
 if(new TextEncoder().encode(JSON.stringify(next,null,2)).length>2000000)throw Error('This combination would exceed the 2 MB export limit.');
 return next;
}
export function newLab(asOf:string):Snapshot{
 return {schemaVersion:1,environment:'Cedar Sound lab',mode:'lab-import',asOf,inventory:[],identity:[],infrastructure:[],findings:[],evidence:[]};
}

export function appendLab(base:Snapshot,incoming:Snapshot):Snapshot{
  if(incoming.mode!=='lab-import')throw Error('Simulated records cannot be added to the lab.');
  const local=localEvidence(incoming);
  const records=[...(incoming.evidence??[]),...local];
  const unsupported=incoming.identity.length>0&&(!local.length||incoming.identity.length!==2||
    !/7-zip/i.test(incoming.identity[1].name)||! /product code/i.test(incoming.identity[1].detail));
  if(incoming.events?.length)throw Error('Use Event logs to add event files.');
  if(incoming.software?.length||!records.length||incoming.inventory.length||incoming.findings.length||incoming.infrastructure.length||unsupported)
    throw Error('Append accepts evidence-only lab files or the 7-Zip collector. Use Import snapshot to replace the view with a full snapshot.');
  const existing=collect(base);
  const pending=records.filter(r=>!existing.some(v=>v.status===r.status&&v.area===r.area&&v.source===r.source&&v.detail===r.detail&&v.subject===r.subject&&Date.parse(v.observedAt)===Date.parse(r.observedAt)));
  return addEvidence(base,pending);
}
