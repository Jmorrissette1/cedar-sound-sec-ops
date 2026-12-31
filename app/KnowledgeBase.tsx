'use client';
import {createElement as h, useState} from 'react';
import articles from './kb-data.json';

const css = `
.kb-grid{display:grid;grid-template-columns:minmax(235px,0.8fr) minmax(0,2fr);gap:18px;align-items:start}
.kb-list{display:flex;flex-direction:column;gap:7px}.kb-search{width:100%;padding:11px 12px;background:#101e27;color:var(--ink);border:1px solid var(--border);border-radius:7px;font:inherit;margin-bottom:12px}
.kb-item{display:flex;flex-direction:column;gap:6px;text-align:left;border:1px solid var(--border);border-radius:8px;background:var(--panel);padding:12px;color:var(--ink);font:inherit;cursor:pointer}
.kb-item[aria-pressed=true]{border-color:var(--green);background:#173937}.kb-item:hover{border-color:var(--green)}.kb-item span{font-size:11px;color:var(--muted)}
.kb-item strong{font-size:14px}.kb-item .kb-status{color:var(--green)}
.kb-article{min-width:0;padding:24px}.kb-article h2{font-size:25px;line-height:1.2;margin:12px 0 6px}.kb-article h3{font-size:17px;margin:23px 0 10px}.kb-article p,.kb-article li{font-size:15px;line-height:1.65}.kb-article ol,.kb-article ul{padding-left:22px}.kb-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.kb-top .kb-id{font-size:12px;color:var(--muted)}
.kb-sub{color:var(--muted);font-size:13px!important}
.kb-runbook{border-top:1px solid var(--border);margin-top:18px;overflow-wrap:anywhere}.kb-runbook h2{font-size:21px;margin:20px 0 12px}.kb-runbook h3{font-size:17px}.kb-runbook pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0b1821;border:1px solid var(--border);border-radius:7px;padding:13px;font:12px/1.6 ui-monospace,Consolas,monospace;color:var(--ink)}.kb-runbook code{font:0.9em ui-monospace,Consolas,monospace;color:#abf4d8}.kb-table{overflow:auto}.kb-runbook table{width:100%;font-size:12px}.kb-runbook td,.kb-runbook th{white-space:normal;min-width:100px}
.kb-filter{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}.kb-filter button{font-size:12px}.kb-filter button[aria-pressed=true]{border-color:var(--green);color:var(--green)}
@media(max-width:850px){.kb-grid{grid-template-columns:1fr}.kb-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}.kb-article{padding:17px}}
@media print{body:has(.kb-article) .sidebar,body:has(.kb-article) .topbar,body:has(.kb-article) .page-heading,body:has(.kb-article) .walkthrough,.kb-selector,.kb-print{display:none!important}body:has(.kb-article) .shell,body:has(.kb-article) .main,.kb-grid{display:block!important;margin:0!important;padding:0!important;width:100%!important}.kb-article,.kb-runbook pre{color:#151515!important;background:white!important;border-color:#aaa!important}.kb-article *{color:#151515!important}body:has(.kb-article){background:white!important}}
`;
export default function KnowledgeBase(){
 const [query,setQuery]=useState('');
 const [category,setCategory]=useState('All');
 const [selected,setSelected]=useState(articles[0].id);
 const visible=articles.filter(a=>(category==='All'||a.category===category)&&[a.id,a.title,a.category,a.scope,a.search,a.status].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
 const a=visible.find(x=>x.id===selected)||visible[0];
 const categories=['All',...new Set(articles.map(a=>a.category))];
 const button=(label:string, pressed:boolean, onClick:()=>void)=>h('button',{key:label,className:'button secondary','aria-pressed':pressed,onClick},label);
 return h('section',{'aria-label':'Knowledge base'},
 h('style',null,css),
 h('div',{className:'kb-grid'},
 h('aside',{className:'kb-selector'},
 h('input',{className:'kb-search',type:'search',placeholder:'Search walkthroughs…','aria-label':'Search knowledge base',value:query,onChange:(e:React.ChangeEvent<HTMLInputElement>)=>setQuery(e.target.value)}),
 h('div',{className:'kb-filter','aria-label':'KB categories'},categories.map(c=>button(c,category===c,()=>setCategory(c)))),
 h('p',{className:'kb-sub',role:'status'},visible.length+' of '+articles.length+' walkthroughs'),
 h('div',{className:'kb-list'},visible.map(x=>h('button',{key:x.id,className:'kb-item','aria-pressed':a?.id===x.id,onClick:()=>setSelected(x.id)},h('span',null,x.id+' · '+x.category),h('strong',null,x.title),h('span',{className:'kb-status'},x.status))))),
 a?h('article',{className:'panel kb-article'},
 h('div',{className:'kb-top'},h('span',{className:'kb-id'},a.id+' / '+a.category),h('span',{className:'badge '+a.tone},a.status)),
 h('h2',null,a.title),h('p',{className:'kb-sub'},a.scope+' · Reviewed Dec 30, 2026'),
 h('div',{className:'kb-top'},h('button',{className:'button secondary kb-print',onClick:()=>window.print()},'Print runbook')),
 h('div',{className:'kb-runbook',dangerouslySetInnerHTML:{__html:a.body}}),
 h('p',{className:'kb-sub'},'Source: '+a.filename+' · Embedded offline reference; independent of the currently loaded snapshot.')):
 h('article',{className:'panel kb-article'},h('h2',null,'No matching walkthroughs'),h('p',null,'Try another search or category.'),button('Clear filters',false,()=>{setCategory('All');setQuery('')}))))
}
