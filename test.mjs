// Test the two-player room flow directly against the included game server.
import assert from 'node:assert/strict'
import server from './server.js'
import core from './core.js'
import Zone from './zone.js'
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
 const transition=send(a,{seq:send(a).ack+1,action:'nextZone'})
 assert.equal(transition.mode,'zone')
 assert.equal(transition.zone.ending,ending)
 assert.equal(transition.state,'play')
 assert.equal(send(b||a).seed,transition.seed)
 assert.equal(send(b||a).zone.stage,0)
 for(const user of [a,b])if(user)call('leave',{code:a.code,token:user.token})
}
assert.equal(rooms.size,0)
console.log('Глава 1 пройдена по обоим маршрутам. Все три концовки проверены.')

// Chapter 2. Explore, spend supplies and make progress across a shared room.
{
 const a=call('create',{mode:'zone',nick:'Ася'})
 const code=a.code,r=rooms.get(code),w=r.world,s=w.zone
 const hero=r.members.get(a.token).p
 const pos=(x,y)=>Object.assign(hero,{x,y})
 let seq=0
 const doIt=action=>call('sync',{code,token:a.token,seq:++seq,action})
 const tick=()=>step(r,1/30,Date.now())
 assert.deepEqual(w.drops,Zone.generate(w.seed).drops)
 assert.ok(w.size===2400&&w.drops.length>450&&w.houses.length>=20)
 doIt('marta');assert.equal(s.stage,0)
 pos(1240,1200);doIt('marta');assert.equal(s.stage,1)
 doIt('skill:run');doIt('skill:run')
 assert.equal(hero.skills.run,1)
 doIt('track:0')
 const [,k,q]=Zone.jobs[Zone.job(w.seed,0,0)]
 hero[k]=q
 doIt('job:0')
 assert.equal(hero[k],0)
 assert.equal(hero.rounds[0],1)
 assert.equal(hero.track,-1)
 assert.equal(hero.points,1)
 assert.equal(s.stock.wire,1)
 pos(1190,1150)
 doIt('build:house');assert.ok(!Zone.home(w))
 for(const t of w.trees.slice(-6)){pos(t.x,t.y);doIt('chop')}
 assert.equal(s.stock.wood,12)
 for(const d of w.drops.slice(-5)){pos(d.x,d.y);tick()}
 assert.equal(s.stock.metal,6)
 doIt('craft:ammo');doIt('craft:wire')
 assert.equal(s.stock.metal,4)
 const build=(x,y,k)=>{pos(x,y);doIt('build:'+k)}
 build(1190,1150,'house');assert.equal(s.stage,2)
 build(1110,1120,'bed');doIt('plant:0')
 assert.equal(s.stage,3)
 build(1100,1170,'fence')
 assert.equal(core.blocked(w,s.fences[0],true),true)
 assert.equal(core.blocked(w,s.fences[0],false),false)
 assert.equal(s.stage,4)
 build(1260,1130,'gen');doIt('link')
 assert.equal(s.stage,5)
 assert.equal(s.stock.wood,0)
 assert.equal(s.power,true)
 const b=call('join',{nick:'Макс',code})
 assert.equal(b.zone.stage,5)
 assert.equal(b.zone.power,true)
 assert.equal(b.players.find(o=>o.id===b.id).skills.run,0)
 pos(1190,1107)
 doIt('sleep:0');assert.equal(s.day,1)
 Object.assign(r.members.get(b.token).p,{x:1180,y:1107})
 doIt('sleep:0')
 assert.equal(s.day,2)
 assert.equal(s.beds[0].growth,60)
 const guest=r.members.get(b.token).p
 const postSleep=[hero.food,guest.food]
 call('sync',{code,token:b.token,seq:1,action:'sleep:0'})
 assert.equal(s.day,2)
 assert.deepEqual([hero.food,guest.food],postSleep)
 pos(1110,1097);doIt('harvest:0')
 assert.equal(hero.veg,3);assert.equal(s.stage,7)
 Object.assign(guest,{x:hero.x,y:hero.y})
 const seeds=guest.seeds
 call('sync',{code,token:b.token,seq:2,action:'harvest:0'})
 assert.equal(guest.seeds,seeds)
 assert.equal(s.beds[0].growth,-1)
 doIt('train');assert.equal(s.stage,7)
 pos(1640,800);doIt('train');assert.equal(s.stage,8)
 pos(1240,1200);doIt('marta')
 assert.equal(call('sync',{code,token:b.token}).zone.stage,9)
 assert.equal(r.state,'play')
 for(const user of [a,b])call('leave',{code,token:user.token})
 assert.equal(rooms.size,0)
}
{
 const w=Zone.generate(21),p=w.p,s=w.zone
 w.z=[];w.drops=[]
 const advance=input=>Zone.tick(w,[{p,input,notify:()=>{}}],.1)
 s.beds.push({growth:0,bonus:0})
 advance({x:1})
 const dx=p.x-1200,normal=100-p.food
 assert.equal(s.beds[0].growth,.1)
 s.clock=145;p.x=1200
 advance({x:1})
 assert.ok(p.x-1200<dx)
 assert.ok(s.beds[0].growth>.29)
 s.clock=205;p.x=1200;w.z=[{x:1285,y:1200,hp:2,cd:0}]
 advance({fire:true})
 assert.equal(p.ammo,24)
 s.clock=30;p.food=100
 advance({fire:true})
 assert.equal(p.ammo,23)
 assert.ok(100-p.food>normal*1.9)
 p.x=2300;advance({x:1})
 assert.ok(p.x>2300)
}
console.log('Глава 2 пройдена. Переход, поручения, умения, лагерь, урожай и погода проверены.')

{
 const w=Zone.generate(86),p=w.p,s=w.zone
 s.beds=[{x:1205,y:1200,growth:5,bonus:1},{x:1310,y:1200,growth:60}]
 assert.equal(Zone.harvestGoal(w,p),s.beds[1])
 s.gen={x:1198,y:1200}
 assert.equal(Zone.nearby(w,p).cmd,'link')
 s.power=true;s.clock=145
 assert.equal(Zone.action(w,p,'inspect:0'),'До урожая около 23 с')
 w.houses.push({base:true,x:p.x,y:p.y,loot:[]})
 s.clock=30;s.day=4
 Zone.action(w,p,'sleep:0')
 assert.equal(s.day,4)
 assert.equal(s.clock,80)
 assert.equal(s.beds[0].growth,60)
 assert.equal(Zone.harvestGoal(w,p),s.beds[0])
}
console.log('Патч проверен. Одновременный сон, созревание и повторный сбор урожая.')
