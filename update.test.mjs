import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const script=readFileSync(new URL('update.js',import.meta.url),'utf8')
function client(protocol='https:',pathname='/'){
 const events={},storage=new Map()
 const t={version:'1.2.4f',reloads:0,requests:0,time:0,main:{hidden:false},radio:{hidden:true},
  active:false,net:null,world:null,saveOK:true,editions:[{version:'1.2.3'}],
  location:{protocol,pathname,reload(){t.reloads++}},
  window:{addEventListener:(name,f)=>events[name]=f},
  document:{hidden:false,querySelector:()=>t.dialog,addEventListener:(name,f)=>events[name]=f},
  $:s=>s==='main'?t.main:t.radio,
  sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  fetch:async(path,opts)=>{
   t.requests++
   t.path=path;t.cache=opts.cache
   if(t.fail)throw Error('offline')
   return {ok:true,json:async()=>{t.during?.();return {version:t.version}}}
  },
  save(){t.saved=true;if(t.full)t.saveOK=false},
  setInterval:f=>t.timer=f,performance:{now:()=>t.time},setTimeout,clearTimeout,AbortController
 }
 runInNewContext(script,t)
 t.check=async()=>{t.time+=61000;await t.timer?.()}
 return t
}
for(const [v,result] of [['1.2.3',0],['1.2.2s',0],['1.2.3f',1],['1.2.10',1],['1.3.0',1],['2.0.0',1],['1.2.4-preview',0],[null,0]]){
 const t=client();t.version=v;await t.check()
 assert.equal(t.reloads,result,v)
}
for(const apply of [t=>t.active=true,t=>t.net={},t=>t.dialog=true,t=>t.radio.hidden=false,
 t=>t.main.hidden=true,t=>t.document.hidden=true,t=>t.saveOK=false]){
 const t=client();apply(t);await t.check();assert.equal(t.requests,0)
 const r=client();r.during=()=>apply(r);await r.check();assert.equal(r.reloads,0)
}
for(const t of [client('file:'),client('https:','/taiga-wifi.html')]){
 await t.check();assert.equal(t.requests,0)
}
const t=client()
t.fail=true;await t.check();assert.equal(t.reloads,0)
t.fail=false;t.world={};t.full=true;await t.check()
assert.ok(t.saved);assert.equal(t.reloads,0)
t.saveOK=true;t.full=false;await Promise.all([t.check(),t.check()])
assert.equal(t.requests,3);assert.equal(t.reloads,1)
assert.equal(t.path,'/news.json');assert.equal(t.cache,'no-store')
await t.check();assert.equal(t.reloads,1)
const blocked=client();blocked.sessionStorage.getItem=()=>{throw Error('disabled')}
await blocked.check();assert.equal(blocked.reloads,0)
console.log('Web auto-update checks passed')
