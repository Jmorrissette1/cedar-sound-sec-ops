import {readFile,writeFile,rename,rm} from 'node:fs/promises'
import {kev,epss,nvd,collectFeed,validID} from '../src/intel.ts'
const path='data/intel.json'
const previous=JSON.parse(await readFile(path,'utf8').catch(e=>{if(e.code==='ENOENT')return '{}';throw e}))
const ids=[...new Set(['CVE-2025-0411',...process.argv.slice(2).map(s=>s.toUpperCase())])]
if(ids.some(id=>!validID(id)))throw Error('Supply CVE identifiers only')
async function update(connector,old){
 try{return {...await collectFeed(connector),failed:null}}
 catch(e){
  console.error(connector.url,e.message)
  process.exitCode=1
  return {...old,failed:new Date().toISOString()}
 }
}
const catalog=await update(kev,previous.catalog)
if(!catalog.data)throw Error('No usable KEV snapshot')
const details={...previous.details}
for(const [index,id] of ids.entries()){
 if(index)await new Promise(resolve=>setTimeout(resolve,6500))
 const [first,nist]=await Promise.all([update(epss(id),details[id]?.first),update(nvd(id),details[id]?.nist)])
 details[id]={first,nist}
}
const tmp=path+'.'+process.pid+'.tmp'
try{
 await writeFile(tmp,JSON.stringify({catalog,details}),'utf8')
 await rename(tmp,path)
}finally{await rm(tmp,{force:true})}
console.log(catalog.data.rows.length,'KEV entries. Requested detail for',ids.join(', '))
