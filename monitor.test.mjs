import assert from 'node:assert/strict'
import {probe,report,servers,update} from './monitor.mjs'

const now=Date.UTC(2026,11,27,19,30,0)
const up={status:'up',ms:70,rooms:2,players:4,version:'1.2.3f'}
const down={status:'down',failure:'HTTP 502'}
const results={render:up,serveo:down}
let calls=0
const noop=async()=>{}
const good=await probe(servers[1],async(url,params)=>{
 assert.ok(url.startsWith(servers[1].url))
 assert.equal(params.headers['serveo-skip-browser-warning'],'true')
 if(!calls++)return {ok:false,status:502}
 return {ok:true,json:async()=>({version:'1.2.3f',rooms:3,activeRooms:1,players:2})}
},noop)
assert.equal(calls,2)
assert.equal(good.rooms,1)
assert.equal(good.players,2)
assert.equal((await probe(servers[0],async()=>({ok:true,json:async()=>({})}),noop)).status,'down')
assert.equal((await probe(servers[0],async()=>({ok:true,json:async()=>({maintenance:true})}),noop)).status,'maintenance')
const first=report(null,results,now)
assert.match(first.text,/23:30:00/)
assert.match(first.text,/HTTP 502/)
assert.match(first.text,/Игроков онлайн — 4/)
assert.equal(first.alert,'')
const second=report(first.history,{render:down,serveo:down},now+300000)
assert.equal(second.alert,'')
const third=report(second.history,{render:down,serveo:down},now+600000)
assert.match(third.alert,/Render недоступен/)
assert.doesNotMatch(third.alert,/Serveo/)
assert.match(third.text,/33,3%/)
const fourth=report(third.history,{render:down,serveo:up},now+900000)
assert.match(fourth.alert,/Serveo снова работает/)
assert.doesNotMatch(fourth.alert,/Render/)
const maintenance=report(fourth.history,{render:{status:'maintenance'},serveo:{...up,status:'slow'}},now+1000000)
assert.match(maintenance.text,/🟠/)
assert.match(maintenance.text,/🟡/)
assert.equal(maintenance.alert,'')
assert.equal(report(maintenance.history,results,now+90000000).history.render.samples.length,1)
let state,pinned,operations=[]
const bot=async(method,body)=>{
 operations.push(method)
 if(method==='getChat')return {pinned_message:pinned}
 if(method==='sendMessage'){
  assert.equal(body.disable_notification,true)
  assert.ok(body.text.length<4096)
  return {message_id:7}
 }
 assert.equal(body.message_id,7)
 if(method==='pinChatMessage'){pinned={message_id:7,text:'📡 Глухой эфир · Состояние серверов\n...'};return true}
 assert.equal(method,'editMessageText')
 return {message_id:7}
}
const run=(opts={})=>update({state,results,bot,save:value=>{state=value},now,log:noop,...opts})
await assert.rejects(run(),/Не найден/)
await run({create:true})
assert.ok(state.pinned)
await run({create:true})
assert.deepEqual(operations,['getChat','getChat','sendMessage','pinChatMessage','editMessageText'])
operations=[]
await run({state:null})
assert.deepEqual(operations,['getChat','editMessageText'])
const saved=state
pinned=null
await run({state:null,create:true,bot:(method,body)=>method==='pinChatMessage'?Promise.reject(Error('403')):bot(method,body)})
assert.equal(state.pinned,false)
assert.equal(state.id,7)
await run()
assert.ok(state.pinned)
assert.equal(operations.filter(o=>o==='sendMessage').length,1)
assert.equal(saved.id,7)
console.log('Проверены статусы, повторы, оповещения, история за сутки, закрепление и восстановление без дубликатов.')
