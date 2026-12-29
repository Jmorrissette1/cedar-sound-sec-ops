import type {Finding,Snapshot} from './model.ts'

export type Signals={exploited?:boolean;ransomware?:boolean;cvss?:number;epss?:number}
export type Context={
 applicability?:'Confirmed'|'Pending'
 criticality?:'Critical'|'High'|'Standard'
 sensitivity?:'Sensitive'|'Standard'
 reachable?:boolean
 control?:'None'|'Installed'|'Verified'
 evidence?:string
 validThrough?:string
 patch?:'Available'|'Unavailable'
 simulated?:Signals
}
export const targets=['24 hours','72 hours','7 days','30 days','90 days']
export const names=['Emergency','Critical','High','Moderate','Low']
export function rankFinding(f:Finding,s:Pick<Snapshot,'mode'|'asOf'>,feed:Signals={}){
 const c=f.risk??{}
 const practice=s.mode==='simulated'&&!!c.simulated
 const signals=practice?c.simulated!:feed
 const known=signals.exploited===true||signals.ransomware===true
 const publicFacing=/^internet[- ]facing$/i.test(f.exposure.trim())
 const confirmed=c.applicability==='Confirmed'
 const critical=c.criticality==='Critical'
 const sensitive=c.sensitivity==='Sensitive'
 const mitigated=!!(c.control==='Verified'&&c.evidence?.trim()&&c.validThrough&&c.validThrough>=s.asOf.slice(0,10))
 const important=critical||c.criticality==='High'||sensitive
 const severe=f.severity==='Critical'||(signals.cvss??0)>=9
 const high=severe||f.severity==='High'||(signals.cvss??0)>=7
 const likely=signals.epss!==undefined&&signals.epss>=0.5
 const external=publicFacing&&c.reachable!==false
 const gaps:string[]=[]
 if(!confirmed)gaps.push('applicability')
 if(!c.criticality)gaps.push('asset criticality')
 if(!c.sensitivity)gaps.push('data sensitivity')
 if(!c.control)gaps.push('control status')
 if(!c.patch)gaps.push('patch availability')
 if(!f.cve&&!practice)gaps.push('CVE mapping')
 if(c.reachable===undefined)gaps.push('reachability')
 if(c.control==='Verified'&&!mitigated)gaps.push('current control evidence')
 if(!/^(internet[- ]facing|internal( \/ privileged)?|segmented)$/i.test(f.exposure.trim()))gaps.push('exposure classification')
 const control=mitigated?'Verified through '+c.validThrough+' · '+c.evidence:
  c.control==='Verified'?'Expired or incomplete evidence. No credit.':(c.control??'Unknown')+' · No credit'
 let level:number,reason:string
 if(f.status==='Verified'){
  level=5;reason='Verified records are excluded from the active queue.'
 }else if(confirmed&&known&&critical&&publicFacing&&c.reachable===true&&!mitigated){
  level=0;reason='Confirmed exposure on a reachable, internet-facing critical asset. Known exploitation and no verified mitigation.'
 }else if(confirmed&&signals.ransomware&&sensitive&&(critical||c.criticality==='High')&&!mitigated){
  level=0;reason='Ransomware history on a high-impact asset with sensitive data and no verified mitigation. Investigate immediately.'
 }else if(known){
  level=1;reason='Known exploitation sets a P1 floor. '+(critical?'Critical infrastructure requires expedited review.':mitigated?'Keep the verified control under review.':'Check exposure and plan an expedited fix.')
 }else if(external&&(severe||sensitive||high&&important&&!mitigated)){
  level=1;reason='Internet exposure combined with severe impact or sensitive data requires expedited review.'
 }else if(!mitigated&&((critical&&high)||(likely&&important&&high))){
  level=1;reason='High impact combined with '+(critical?'critical infrastructure.':'elevated exploitation probability.')
 }else if(high||important||external||likely){
  level=2;reason='Elevated severity, exposure, asset impact or exploitation probability warrants prompt remediation.'
 }else if(f.severity==='Medium'||(signals.cvss??0)>=4||gaps.length){
  level=3;reason='Moderate severity or incomplete evidence. Resolve gaps before assigning low priority.'
 }else{
  level=4;reason='Low severity with documented context and no higher-priority trigger.'
 }
 const provisional=level!==5&&(gaps.length>0||level===0&&!(critical&&publicFacing&&c.reachable===true))
 const response=level===5?'Retain verification evidence.':
  (level===0?'Notify leadership and the owner immediately. Check for compromise. ':
   level===1?'Notify the owner, start monitoring and schedule expedited remediation. ':'')+
  (!confirmed?'Validate applicability before changing the asset. ':'')+
  (c.patch==='Unavailable'?'Apply and verify compensating controls, monitor, and request a time-limited exception if the target cannot be met.':
   c.patch==='Available'?'Plan a safe change, then rescan and verify.':'Confirm a safe fix or mitigation and verify the result.')
 return {level,reason,response,gaps,control,mitigated,signals,known,practice,provisional,
  priority:level===5?'Verified':'P'+level,target:targets[level]??'Closed'}
}
export type Decision=ReturnType<typeof rankFinding>
export function compareRisk(a:Finding,b:Finding,ranks:Map<string,Decision>){
 const x=ranks.get(a.id)!,y=ranks.get(b.id)!
 const order=['Critical','High','Medium','Low']
 return x.level-y.level||Number(x.mitigated)-Number(y.mitigated)||
  Number(y.known)-Number(x.known)||Number(!!y.signals.ransomware)-Number(!!x.signals.ransomware)||
  a.due.localeCompare(b.due)||order.indexOf(a.severity)-order.indexOf(b.severity)||
  (y.signals.epss??-1)-(x.signals.epss??-1)||(y.signals.cvss??-1)-(x.signals.cvss??-1)||a.id.localeCompare(b.id)
}
