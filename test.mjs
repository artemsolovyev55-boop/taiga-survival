// Test the two-player room flow directly against the included game server.
import assert from 'node:assert/strict'
import server from './server.js'
import core from './core.js'
const {handle,rooms,step}=server
const call=(op,params={})=>handle({op,...params})
assert.ok(call('create',{nick:' '}).error)
const host=call('create',{nick:'Лиса',mode:'survival'})
const code=host.code
const sync=(user,options={})=>call('sync',{code,token:user.token,...options})
assert.equal(host.state,'play')
assert.equal(host.mode,'survival')
assert.equal(host.players.length,1)
sync(host,{x:-1})
step(rooms.get(code),1/30,Date.now())
assert.ok(sync(host).players[0].x<600)
for(const nick of [undefined,' ', 'лиса'])assert.ok(call('join',{code,nick}).error)
const friend=call('join',{code,nick:'Волк'})
assert.equal(host.seed,friend.seed)
assert.deepEqual(sync(host).players.map(o=>o.nick),['Лиса','Волк'])
assert.equal(sync(friend).state,'play')
for(const user of [host,friend])assert.ok(call('leave',{code,token:user.token}).left)
assert.equal(rooms.size,0)
console.log('Проверка пройдена. Мир создан, второй игрок вошёл, комната закрыта.')

// Both routes, all broadcasts and server-side validation in one- and two-player rooms.
const {chapterSite}=core
for(const ending of ['bus','town','both']){
 const a=call('create',{mode:'story',nick:'Лида'})
 const r=rooms.get(a.code),w=r.world
 const hero=r.members.get(a.token).p
 const send=(user,options={})=>call('sync',{code:a.code,token:user.token,...options})
 let seq=0
 const act=cmd=>send(a,{seq:++seq,action:'story:'+cmd})
 function approach(){
  const {x,y}=chapterSite(w)
  Object.assign(hero,{x,y})
 }
 assert.equal(a.chapter.stage,0)
 assert.ok(w.houses.every(h=>h.loot.every(o=>o.k!==0)))
 assert.equal(act('0:next').chapter.stage,0) // out of range
 approach()
 assert.equal(act('8:bus').state,'play')
 assert.equal(act('0:next').chapter.stage,1)
 const b=ending==='town'?null:call('join',{code:a.code,nick:'Друг'})
 if(b)assert.equal(b.chapter.stage,1)
 for(const i of [1,2]){
  approach()
  assert.equal(act(i+':next').chapter.stage,i+1)
 }
 approach()
 if(ending==='both'){
  assert.equal(act('3:detour').chapter.stage,5)
  approach()
  assert.equal(act('5:next').chapter.backup,true)
  approach()
  act('6:next')
 }else{
  assert.equal(act('3:direct').chapter.stage,4)
  approach()
  act('4:next')
 }
 assert.equal(w.chapter.stage,7)
 assert.ok(w.z.some(o=>Math.hypot(o.x-w.tower.x,o.y-w.tower.y)<90))
 assert.equal(act('8:town').state,'play')
 hero.x+=65
 step(r,1/30,Date.now())
 assert.equal(w.chapter.seconds,15)
 approach()
 w.z=[] // isolate the timer from combat
 for(let i=0;i<451;i++)step(r,1/30,Date.now())
 assert.equal(w.chapter.stage,8)
 if(!w.chapter.backup)assert.equal(act('8:both').state,'play')
 assert.equal(act('8:'+ending).state,'won')
 assert.equal(send(b||a).chapter.ending,ending)
 assert.equal(act('8:bus').chapter.ending,ending)
 for(const user of [a,b])if(user)call('leave',{code:a.code,token:user.token})
}
assert.equal(rooms.size,0)
console.log('Глава 1 пройдена по обоим маршрутам. Все три концовки проверены.')
