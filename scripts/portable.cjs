// Local-only HTML build. Compile the existing React components and bundle their dependencies.
const fs = require('node:fs'), path = require('node:path'), ts=require('typescript');
const webpack = require('next/dist/compiled/webpack/webpack');
webpack.init();
const base=path.resolve('.portable');
for(const d of ['src','app','data'])fs.mkdirSync(path.join(base,d),{recursive:true});
for (const name of ['app/Intelligence.tsx','src/model.ts','src/visibility.ts','app/Visibility.tsx','app/page.tsx']) {
 const src=fs.readFileSync(name,'utf8').replace("import './cedar-visibility.css';","").replaceAll("./visibility.ts'","./visibility'");
 const js=ts.transpileModule(src,{fileName:name,compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 fs.writeFileSync(path.join(base,name.replace(/\.tsx?$/,'.js')),js);
}
for(const moduleName of ['correlation','exploitation','scope','risk','events']) fs.writeFileSync(path.join(base,'src/'+moduleName+'.js'),ts.transpileModule(
 fs.readFileSync('src/'+moduleName+'.ts','utf8').replaceAll("./correlation.ts'","./correlation'"),
 {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}
).outputText);
const modelPath=path.join(base,'src/model.js');
fs.writeFileSync(modelPath,fs.readFileSync(modelPath,'utf8').replaceAll('./events.ts','./events.js'));
fs.copyFileSync('data/intel.json',path.join(base,'data/intel.json'));
fs.copyFileSync('data/demo.json',path.join(base,'data/demo.json'));
fs.writeFileSync(path.join(base,'app/KnowledgeBase.js'),ts.transpileModule(fs.readFileSync('app/KnowledgeBase.tsx','utf8'),{fileName:'app/KnowledgeBase.tsx',compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText);
fs.copyFileSync('app/kb-data.json',path.join(base,'app/kb-data.json'));
fs.writeFileSync(path.join(base,'entry.js'),"import React from 'react';import{createRoot}from'react-dom/client';import Home from './app/page';createRoot(document.getElementById('root')).render(React.createElement(Home));");
webpack.webpack({mode:'production',entry:path.join(base,'entry.js'),output:{path:base,filename:'client.js',publicPath:''},
 module:{rules:[{test:/js$/,resolve:{fullySpecified:false}}]},devtool:false,optimization:{minimize:false},performance:{hints:false}},(err,stats)=>{
 if(err)throw err;
 if(stats.hasErrors())throw Error(stats.toString({all:false,errors:true}));
 const assets=stats.toJson({all:false,assets:true}).assets;
 if(assets.length!==1)throw Error('Expected a single JS bundle');
 const js=fs.readFileSync(path.join(base,'client.js'),'utf8').replace(/<\/script/gi,'<\\/script');
 const css=fs.readFileSync('app/globals.css','utf8')+'\n'+fs.readFileSync('app/cedar-visibility.css','utf8');
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; object-src \'none\'"><title>Cedar Sound · Security operations</title><style>'+css+'</style></head><body><div id="root"></div><script>'+js+'</script></body></html>';
 fs.writeFileSync('Cedar-Sound-Dashboard.html',html);
 console.log('Portable dashboard built.',html.length,'characters');
});
