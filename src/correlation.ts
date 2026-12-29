import type {Snapshot} from './model.ts'

export const advisory='CVE-2025-0411'
export const fixed='24.09'
type Range={id:string,sevenZipUpper:string|null}
type Decision='Review required'|'Potentially affected'|'Outside range'
type Result={decision:Decision,reason:string,versions:string[],device:string|null,observedAt:string|null,provenance:string}
function release(value:string){
 // Only stable 7-Zip release numbers and zero-padded MSI suffixes.
 const m=/^([1-9]\d?)\.(\d\d)(?:\.0{1,3}){0,2}$/.exec(value.trim())
 return m?Number(m[1])*100+Number(m[2]):null
}
export function compareRelease(value:string):Decision{
 const n=release(value)
 return n===null?'Review required':n<release(fixed)!?'Potentially affected':'Outside range'
}
export function correlate(s:Snapshot,range?:Range,failed=false):Result{
 const versions:string[]=[]
 const provenance='provenance' in s && typeof s.provenance==='string'?s.provenance:''
 const [head,...rows]=s.identity
 const device=s.mode==='lab-import'?/^([\w.-]+) \| 7-Zip [\d.]+ x64 local check$/i.exec(head?.name??'')?.[1]??null:null
 function result(decision:Decision,reason:string):Result{
  return {decision,reason,versions,device,observedAt:device?s.asOf:null,provenance}
 }
 const review=(reason:string)=>result('Review required',reason)
 if(!device)return review('Import the original 7-Zip collector JSON. A target label, summary or appended note alone cannot establish the installed version.')
 const summary=/^Machine registrations = (\d+)\. Standard 7z\.exe present = (True|False)\./i.exec(head.detail)
 let uncertain=false
 for(const row of rows){
  const name=/^7-Zip (\d+\.\d\d)(?: \((?:x64|x86|arm64) edition\))?$/i.exec(row.name)
  const actual=/^Display version = ([^|]+?) \| Windows Installer = (?:True|False) \| Product code =/i.exec(row.detail)?.[1]
  if(!name||!actual||release(actual)===null||release(actual)!==release(name[1])){
   uncertain=true
   continue
  }
  versions.push(actual.trim())
 }
 if(failed||range?.id!==advisory||range.sevenZipUpper!==fixed)
  return review('The NVD record is missing, failed to refresh or differs from the reviewed 24.09 boundary. Check the advisory.')
 if(versions.some(v=>compareRelease(v)==='Potentially affected'))
  return result('Potentially affected','At least one registration predates 24.09. Confirm the executable and prioritize the affected installation. A newer copy does not clear it.')
 if(uncertain||!versions.length||!summary||Number(summary[1])!==rows.length||summary[2].toLowerCase()!=='true')
  return review('Missing, inconsistent or incomplete installation evidence. Recheck the executable and every registry entry.')
 if(s.evidence?.some(e=>e.area==='software'&&/7-zip/i.test(e.subject+' '+e.detail)))
  return review('Additional 7-Zip observations need reconciliation. Import a fresh standalone collector snapshot.')
 return result('Outside range','All reported versions meet the 24.09 boundary. Set aside this CVE for those registrations only. Portable copies and other vulnerabilities remain unassessed.')
}
