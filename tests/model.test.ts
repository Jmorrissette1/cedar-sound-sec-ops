import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coverage, findingMetrics, isOverdue, validateSnapshot, ageBuckets, activityBuckets, type Inventory} from '../src/model.ts';
const sample=validateSnapshot(JSON.parse(readFileSync(new URL('../data/demo.json',import.meta.url),'utf8')));
const row=(d:number,e:number,x=0,u=0):Inventory=>({name:'Test',source:'Mock',discovered:d,enrolled:e,decommissioned:x,unsupported:u});
test('Cedar fixture reconciles: 1000 discovered, 850 eligible, 765 enrolled',()=>{
 const c=coverage(sample.inventory);assert.equal(c.discovered,1000);assert.equal(c.eligible,850);assert.equal(c.excluded,150);assert.equal(c.enrolled,765);assert.equal(c.remaining,85);assert.equal(c.coveragePercent,90);assert.equal(c.additionalToTarget,77);
});
test('zero eligible has null coverage',()=>assert.equal(coverage([row(5,0,5)]).coveragePercent,null));
test('zero enrollments with eligible assets is zero coverage',()=>assert.equal(coverage([row(5,0)]).coveragePercent,0));
test('all enrolled means 100% coverage and no remaining work',()=>{const c=coverage([row(100,100)]);assert.equal(c.coveragePercent,100);assert.equal(c.remaining,0);assert.equal(c.additionalToTarget,0)});
test('target requires whole-asset ceiling',()=>assert.equal(coverage([row(3,1)],99).additionalToTarget,2));
test('invalid negative, fractional, excessive and target counts are rejected',()=>{for(const r of [row(-1,0),row(3,1.5),row(3,4),row(3,0,2,2)])assert.throws(()=>coverage([r]));assert.throws(()=>coverage([row(3,2)],101))});
test('verified records are excluded from open and overdue counts',()=>{const m=findingMetrics(sample.findings,sample.asOf);assert.equal(m.open,7);assert.equal(m.critical,2);assert.equal(m.overdue,2);assert.equal(m.verified,1)});
test('due date is inclusive and verification suppresses overdue',()=>{const f=sample.findings[0];assert.equal(isOverdue(f,f.due+'T23:00:00Z'),false);assert.equal(isOverdue(f,'2027-01-01T00:00:00Z'),true);assert.equal(isOverdue({...f,status:'Verified'},'2027-01-01T00:00:00Z'),false)});
test('schema rejects duplicate, impossible date and invalid enumeration',()=>{for(const mutate of [(s:any)=>s.findings.push({...s.findings[0]}),(s:any)=>s.findings[0].due='2027-02-31',(s:any)=>s.findings[0].status='Closed',(s:any)=>s.schemaVersion=99]){const s=structuredClone(sample);mutate(s);assert.throws(()=>validateSnapshot(s))}});

test('age chart counts only open records within mutually exclusive age buckets',()=>{const rows=ageBuckets(sample.findings,sample.asOf);assert.equal(rows.reduce((a,b)=>a+b.Critical+b.High+b.Medium+b.Low,0),7);assert.equal(rows[0].Critical,1);assert.equal(rows[1].Critical,1)});
test('activity chart uses real fixture dates, not invented trend values',()=>{const rows=activityBuckets(sample.findings,sample.asOf);assert.equal(rows.reduce((a,b)=>a+b.opened,0),8);assert.equal(rows.reduce((a,b)=>a+b.verified,0),1)});
