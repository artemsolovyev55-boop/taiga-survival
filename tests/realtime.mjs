import assert from 'node:assert/strict'
import {once} from 'node:events'
import WebSocket from 'ws'
import game from '../server.js'

// No simulation timer here: compare both transports on exactly the same tick.
const http=game.createServer().listen(0,'127.0.0.1')
await once(http,'listening')
const origin='http://127.0.0.1:'+http.address().port
const url=origin.replace('http:','ws:')+'/room'
const clients=new Set()
function connect(site=origin){
 const ws=new WebSocket(url,{origin:site})
 clients.add(ws)
 return ws
}
async function post(cmd){
 const res=await fetch(origin+'/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)})
 assert.ok(res.ok)
 return res.json()
}
const sync=({code,token,rev},cmd={})=>({op:'sync',code,token,rev,...cmd})
async function exchange(ws,...commands){
 const responses=[]
 const reply=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Нет ответа на sync')),3000)
  function read(msg){
   responses.push(JSON.parse(msg))
   if(responses.length===commands.length){
    clearTimeout(timer)
    ws.off('message',read)
    resolve(responses)
   }
  }
  ws.on('message',read)
 })
 for(const cmd of commands)ws.send(JSON.stringify(cmd))
 return reply
}
try{
 assert.equal((await (await fetch(origin+'/status.json')).json()).websocket,true)
 await assert.rejects(once(connect('https://unrelated.invalid'),'open'),/401/)
 const invalid=connect()
 await once(invalid,'open')
 invalid.send(JSON.stringify({op:'create',nick:'Лиса'}))
 assert.equal((await once(invalid,'close'))[0],1008)
 assert.equal(game.rooms.size,0)

 const host=await post({op:'create',mode:'arena',nick:'Лиса'})
 assert.equal(host.websocket,true)
 const players=[host]
 for(let i=1;i<16;i++)players.push(await post({op:'join',nick:'Боец'+i,code:host.code}))
 const full=await post(sync(host))
 const channels=players.map(()=>connect())
 await Promise.all(channels.map(ws=>once(ws,'open')))
 const frames=await Promise.all(channels.map((ws,i)=>exchange(ws,sync(players[i]))))
 for(const [i,[state]] of frames.entries()){
  assert.equal(state.players.length,16)
  for(const [j,p] of state.players.entries()){
   if(i===j)assert.deepEqual(p,full.players[j])
   else{
    assert.ok(!('ammo' in p))
    for(const key of ['id','nick','x','y','face','hp','shield','light','lookX','lookY','score','rifle'])
     assert.equal(p[key],full.players[j][key])
   }
  }
  assert.equal(state.token,undefined)
 }
 const size=obj=>Buffer.byteLength(JSON.stringify(obj))
 assert.ok(size(frames[0][0])<size(full)*.6)
 console.log('Ангар · 16 игроков · JSON до и после, байт:',size(full),size(frames[0][0]))
 const action=sync(host,{seq:1,action:'light'})
 const [a,b,c]=await exchange(channels[0],action,action,sync(host,{seq:2,action:'grenade'}))
 assert.deepEqual([a.ack,b.ack,c.ack],[1,1,2])
 assert.equal(b.players[0].light,false)
 assert.equal(c.bombs.length,1)
 const closed=once(channels[0],'close')
 const resumed=await post(sync(host,{seq:2,action:'grenade'}))
 await closed
 assert.equal(resumed.bombs.length,1)
 assert.equal(resumed.id,host.id)
 assert.equal(resumed.players[0].light,false)
 const bad=connect()
 await once(bad,'open')
 const [denied]=await exchange(bad,sync({...host,token:'invalid'}))
 assert.ok(denied.error)
 assert.equal(denied.players,undefined)
 for(const p of players)assert.ok((await post({...sync(p),op:'leave'})).left)
 assert.equal(game.rooms.size,0)
 for(const mode of ['zone','survival','story','mission']){
  const seat=await post({op:'create',mode,nick:'Сова'})
  const ws=connect()
  await once(ws,'open')
  const cmd=sync(seat,{rev:-1})
  const [first,again]=await exchange(ws,cmd,cmd)
  assert.ok(first.houses)
  assert.equal(again.houses,undefined)
  const r=game.rooms.get(seat.code)
  if(mode==='zone')r.world.rev++
  else r.rev++
  const [next]=await exchange(ws,cmd)
  assert.ok(next.houses)
  assert.equal(next.rev,first.rev+1)
  assert.ok((await post({...sync(seat),op:'leave'})).left)
 }
 console.log('WebSocket · синхронизация, версии карты, команды без повторов и переход на HTTP проверены.')
}finally{
 for(const ws of clients)ws.terminate()
 http.close()
}
