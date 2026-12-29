import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'

test('Dashboard labels omit arrow glyphs and decorative navigation icons',()=>{
  for(const path of readdirSync('app',{recursive:true,encoding:'utf8'})){
    if(!path.endsWith('.tsx'))continue
    const source=readFileSync('app/'+path,'utf8')
    const forbidden=source.match(/[←→↑↓↗↘➔➜➝➞⟶]|&(?:rarr|larr|darr|uarr);|\bnav-icon\b/u)
    assert.equal(forbidden?.[0],undefined,path+' contains '+forbidden?.[0])
  }
})
