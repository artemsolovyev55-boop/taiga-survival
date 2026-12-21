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
  Object.assign(hero,{x,y:y+10})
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
 // Leave along the clear road. East of the tower a house can occupy the test point.
 hero.y=w.tower.y-65
 assert.ok(!core.blocked(w,hero))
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
 doIt('job:0:0')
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
 assert.equal(core.blocked(w,s.fences[0],false),true)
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
 // A shot in fog still costs a round, but falls short of a distant target.
 assert.equal(p.ammo,23)
 assert.equal(w.z[0].hp,2)
 assert.ok(p.shot.x<1285)
 s.clock=30;p.food=100
 advance({});advance({});advance({fire:true})
 assert.equal(p.ammo,22)
 assert.equal(w.z[0].hp,1)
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

// A player may set up camp and harvest before accepting the main quest.
{
 const w=Zone.generate(9),p=w.p,s=w.zone
 w.z=[]
 s.stock.wood=12
 const at=(x,y,cmd)=>{
  Object.assign(p,{x,y})
  return Zone.action(w,p,cmd)
 }
 at(1190,1150,'build:house')
 w.drops.push({x:1110,y:1097,k:'metal',q:2},{x:1110,y:1030,k:'metal',q:2,used:true})
 at(1110,1120,'build:bed')
 at(1110,1120,'plant:0')
 s.beds[0].growth=60
 at(1110,1120,'harvest:0')
 assert.equal(s.harvest,1)
 assert.equal(s.stage,0)
 at(1240,1200,'marta')
 assert.equal(s.stage,3)
 const older=structuredClone(w)
 older.zone.stage=2
 older.drops.at(-2).used=false
 Zone.restore(older)
 assert.equal(older.zone.stage,3)
 assert.ok(older.drops.slice(-2).every(d=>d.used))
 const restored=structuredClone(older)
 Zone.restore(older)
 assert.deepEqual(older,restored)
 s.clock=239.99
 Zone.tick(w,[{p,input:{},notify:()=>{}}],.03)
 assert.equal(w.drops.at(-2).used,true)
 assert.equal(w.drops.at(-1).used,false)
}

// Two different network requests coming from a double tap on one offer.
{
 const a=call('create',{mode:'zone',nick:'Луч'})
 const r=rooms.get(a.code),p=r.members.get(a.token).p
 Object.assign(p,{x:1240,y:1200,cans:10,veg:10,ammo:30,kits:10})
 const give=(seq,round)=>call('sync',{code:a.code,token:a.token,seq,action:'job:0:'+round})
 give(1,0)
 const after=structuredClone(p)
 give(2,0)
 assert.deepEqual(p,after)
 assert.equal(r.world.zone.stock.wire,1)
 give(3,1)
 assert.equal(p.rounds[0],2)
 assert.equal(r.world.zone.stock.wire,2)
 call('leave',{code:a.code,token:a.token})
}
console.log('Проверены ранний урожай, припасы под постройками и двойная сдача поручений.')

// A single large frame must not let a player tunnel through a wall or a trunk.
{
 const h={x:300,y:300,loot:[]},w={size:700,houses:[h],trees:[],z:[]}
 const walk=(x,y,dx,dy,enemy=false)=>{
  const o={x,y}
  core.move(w,o,dx,dy,enemy)
  assert.ok(!core.blocked(w,o,enemy))
  return o
 }
 assert.equal(walk(230,300,150,0).x,250)
 assert.equal(walk(370,300,-150,0).x,350)
 assert.ok(walk(300,220,0,180).y<=261)
 assert.ok(walk(322,360,0,-140).y>=334)
 assert.ok(walk(240,270,120,40).x<=250)
 assert.ok(walk(300,360,0,-140,true).y>=334)
 assert.ok(!core.clearShot(w,{x:230,y:300},{x:370,y:300}))
 for(const x of [288,300,312]){
  const o=walk(x,344,0,-44)
  assert.ok(core.inside(o,h,-8))
  core.move(w,o,0,52)
  assert.ok(o.y>=334)
 }
 assert.ok(walk(300,300,140,0).x<=332)
}
{
 const w=Zone.generate(31),p=w.p,s=w.zone
 for(const [x,y] of [[1285,1170],[1120,1155],[1292,1228],[1640,800],[1158,1198]]){
  assert.ok(core.blocked(w,{x,y}))
  assert.ok(core.blocked(w,{x,y},true))
 }
 Object.assign(p,{x:1285,y:1170})
 Zone.restore(w)
 assert.ok(!core.blocked(w,p))
 Object.assign(p,{x:1200,y:1200})
 core.move(w,p,-70,0)
 assert.equal(p.x,1166)
 Zone.action(w,p,'chop')
 core.move(w,p,-16,0)
 assert.equal(p.x,1150)
 s.fences.push({x:1200,y:1200})
 Object.assign(p,{x:1200,y:1224})
 core.move(w,p,0,-60)
 assert.equal(p.y,1206)
 const cmd=Zone.nearby(w,p).cmd
 assert.equal(cmd,'vault:0:south')
 s.beds.push({x:1200,y:1176,growth:-1})
 assert.ok(core.blocked(w,s.beds[0]))
 Zone.action(w,p,cmd)
 assert.equal(p.y,1206)
 s.beds.length=0
 Zone.action(w,p,cmd)
 assert.equal(p.y,1186)
 Zone.action(w,p,cmd)
 assert.equal(p.y,1186)
 s.gen={x:1200,y:1240}
 assert.ok(core.blocked(w,s.gen))
}
// Old saves allowed a generator directly in front of the threshold.
{
 const w=Zone.generate(31),p=w.p
 w.houses.push({x:1200,y:1100,base:true,loot:[]})
 Object.assign(p,{x:1200,y:1100})
 w.zone.gen={x:1200,y:1150}
 Zone.restore(w)
 core.move(w,p,0,45)
 assert.ok(p.y>=1134)
 core.move(w,p,35,0)
 assert.ok(Math.abs(p.x-1235)<.001)
 w.zone.gen=null
 assert.ok(Zone.plan(w,{x:1200,y:1173},'fence').blocked)
}
// Include seeds where junk used to block a door after collisions were enabled.
for(const seed of [2438785612,3061458270,1106287680,45]){
 for(const w of [core.generateWorld(seed),Zone.generate(seed)]){
  if(!w.zone)core.beginChapter(w)
  assert.ok(!core.blocked(w,w.p))
  assert.ok(w.z.every(o=>!core.blocked(w,o,true)))
  assert.ok((w.drops||[]).every(o=>!core.blocked(w,o,true)))
  for(const h of w.houses){
   const o={x:h.x,y:h.y+40}
   assert.ok(!core.blocked(w,o))
   core.move(w,o,0,-40)
   assert.ok(core.inside(o,h,-5))
   core.move(w,o,0,40)
   assert.ok(!core.inside(o,h))
  }
 }
}
{
 const a=call('create',{mode:'zone',nick:'Лось'}),code=a.code,r=rooms.get(code)
 const b=call('join',{code,nick:'Сова'})
 const read=()=>call('sync',{code,token:b.token}).players.find(o=>o.id===a.id).x
 const left=action=>{
  call('sync',{code,token:a.token,x:-1,seq:action?1:0,action})
  for(let i=0;i<24;i++)step(r,1/30,Date.now())
 }
 left()
 assert.ok(read()>=1166&&read()<1169)
 left('chop')
 assert.ok(read()<1158)
 for(const user of [a,b])call('leave',{code,token:user.token})
}
console.log('Проверены стены, двери, препятствия, перелезание и рубка дерева в сетевой комнате.')

// Saving, old saves, slot limits and recovering the remainder of a pile.
const {Field}=core
{
 const w=Zone.generate(74),p=w.p
 assert.equal(Field.capacity(p),12)
 assert.equal(Field.load(p),7)
 Object.assign(p,{ammo:22,cans:7,kits:1,seeds:3})
 assert.equal(Field.load(p),12)
 assert.ok(!Field.give(p,'cans',1))
 const loot={id:w.nextLoot++,source:'infected',x:p.x,y:p.y,items:{ammo:8,cans:1,metal:2}}
 w.trophies.push(loot)
 Zone.action(w,p,'search:1:all')
 assert.equal(p.ammo,24)
 assert.equal(w.zone.stock.metal,2)
 assert.deepEqual(loot.items,{ammo:6,cans:1})
 assert.equal(Zone.action(w,p,'search:1:ammo'),'Рюкзак полон · Освободи место')
 const before=structuredClone(w.zone.stock)
 assert.equal(Zone.action(w,p,'craft:ammo'),'Рюкзак полон')
 assert.deepEqual(w.zone.stock,before)
 Zone.action(w,p,'drop:cans')
 assert.equal(p.cans,6)
 assert.equal(w.trophies[1].items.cans,1)
 Zone.action(w,p,'search:1:ammo')
 assert.equal(p.ammo,30)
 assert.equal(Field.load(p),12)
 const restored=JSON.parse(JSON.stringify(w))
 Zone.restore(restored)
 assert.deepEqual(restored.trophies,w.trophies)
 assert.equal(restored.nextLoot,w.nextLoot)
 const old=core.generateWorld(3)
 old.z=old.z.filter(z=>!z.renegade)
 delete old.trophies;delete old.p.pack;delete old.p.cans
 old.p.ammo=107
 Field.init(old);Field.init(old)
 assert.equal(old.p.ammo,107)
 assert.equal(old.z.filter(z=>z.renegade).length,6)
 assert.equal(Field.capacity(old.p),12)
}
// A Renegade telegraphs a shot and loses sight behind a solid barrier.
{
 const w=Zone.generate(32),p=w.p,z=w.z.find(o=>o.renegade)
 Object.assign(z,{x:1200,y:1140,origin:1140})
 Field.fight(w,z,[p],.6)
 assert.equal(p.hp,100)
 assert.ok(z.aim>0)
 w.zone.fences.push({x:1200,y:1170})
 Field.fight(w,z,[p],.2)
 assert.equal(z.aim,0)
 assert.equal(p.hp,100)
 w.zone.fences=[]
 Field.fight(w,z,[p],.8)
 assert.equal(p.hp,88)
 assert.ok(z.shot)
 Field.fight(w,z,[p],.2)
 assert.equal(p.hp,88)
 const p2={pack:2,cans:5,kits:3,ammo:39}
 Zone.enterChapter(p2,p2,2)
 assert.equal(Field.capacity(p2),32)
 assert.equal(p2.cans,5)
 assert.equal(p2.ammo,39)
}
// Kill on the server, join mid-session and race for the same items.
for(const mode of ['zone','survival','mission','story']){
 const a=call('create',{mode,nick:'Охотник'}),code=a.code
 const r=rooms.get(code),w=r.world,p=r.members.get(a.token).p
 const z=w.z.find(z=>z.renegade&&z.post===1)
 assert.ok(z)
 Object.assign(z,{x:p.x,y:p.y+50,origin:p.y+50})
 w.z=[z];w.drops=[]
 const send=(user,options={})=>call('sync',{code,token:user.token,...options})
 assert.equal(send(a).z[0][2],3)
 for(let i=0;i<22;i++){
  send(a,{fire:true})
  step(r,1/30,Date.now())
 }
 assert.equal(w.z.length,0)
 assert.equal(w.trophies.length,1)
 const t=w.trophies[0]
 assert.equal(t.source,'renegade')
 const take='search:'+t.id+':all'
 send(a,{seq:1,action:take})
 assert.equal(p.pack,0)
 assert.equal(w.trophies.length,1)
 Object.assign(p,{x:t.x,y:t.y})
 const b=call('join',{code,nick:'Следопыт'})
 const q=r.members.get(b.token).p
 assert.equal(b.trophies[0].items.pack,2)
 assert.ok(Field.reachable(w,q,t))
 const ammo=p.ammo
 send(a,{seq:2,action:'search:'+t.id+':pack'})
 assert.equal(Field.capacity(p),32)
 assert.equal(p.ammo,ammo)
 send(b,{seq:1,action:take})
 assert.equal(q.pack,0)
 assert.equal(w.trophies.length,0)
 send(a,{seq:3,action:take})
 assert.equal(p.ammo,ammo)
 if(mode==='zone')assert.equal(w.zone.stock.metal,2)
 if(mode==='survival')assert.equal(q.scrap,2)
 const infected={x:p.x,y:p.y}
 w.z.push(infected)
 Field.defeated(w,infected,mode==='survival')
 Field.defeated(w,infected,mode==='survival')
 assert.equal(w.trophies.length,1)
 assert.equal(w.trophies[0].source,'infected')
 for(const user of [a,b])call('leave',{code,token:user.token})
}
console.log('Рюкзаки, Ренегаты, обыск, сохранения и одновременный сбор добычи проверены.')
{
 const w=core.generateWorld(11),p=w.p
 Object.assign(p,{ammo:21,cans:9})
 Field.resupply(w,p,24)
 assert.equal(p.ammo,24)
 assert.equal(w.trophies[0].items.ammo,21)
 assert.equal(Field.load(p),Field.capacity(p))
 const camp=Zone.generate(14)
 camp.zone.stock.wood=6
 Object.assign(camp.p,{x:1190,y:1107})
 Zone.action(camp,camp.p,'drop:kits')
 camp.p.y+=43
 Zone.action(camp,camp.p,'build:house')
 assert.ok(Zone.home(camp))
 assert.ok(!core.blocked(camp,camp.trophies[0],true))
}

// A phone owns a separate simulation, even if another host has the same room code.
{
 const {default:createRooms}=await import('./rooms.js')
 let next=0
 const local=()=>createRooms(core,Zone,{randomInt:(_,max)=>max?123456:42,tokenHex:()=>String(++next)})
 const a=local(),b=local()
 const me=a.handle({op:'create',mode:'survival',nick:'Лиса'})
 const other=b.handle({op:'create',mode:'zone',nick:'Рысь'})
 assert.equal(me.code,other.code)
 const join=nick=>a.handle({op:'join',code:me.code,nick})
 assert.ok(join('  ').error)
 assert.ok(join('лиса').error)
 const guests=['Рысь','Волк','Лось'].map(join)
 assert.equal(guests[2].players.length,4)
 assert.ok(join('Лида').error)
 const sync=user=>a.handle({op:'sync',token:user.token,code:me.code,x:-1})
 assert.ok(sync(other).error)
 sync(me)
 a.tick()
 assert.ok(sync(me).players[0].x<me.players[0].x)
 for(const user of [...guests,me])assert.ok(a.handle({op:'leave',code:me.code,token:user.token}).left)
 assert.equal(a.rooms.size,0)
 assert.equal(b.rooms.get(other.code).members.size,1)
 assert.equal(rooms.size,0)
}
{
 const {default:offline}=await import('./offline.cjs')
 const html=offline()
 assert.match(html,/id="local"/)
 assert.doesNotMatch(html,/<script\s+src=/i)
 for(const [,js] of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Function(js)
}
console.log('Проверены автономная сборка, независимые миры и вход по никнейму для четырёх игроков.')

// Free aim, including misses, uses the same ammunition and collision rules in every mode.
for(const mode of ['mission','survival','story','zone']){
 const host=call('create',{mode,nick:'Беркут'})
 const {code,token}=host,r=rooms.get(code),w=r.world,p=r.members.get(token).p
 const fire=(ax,ay)=>{
  p.cd=0
  call('sync',{code,token,fire:true,ax,ay})
  step(r,1/30,Date.now())
 }
 w.z=[];w.trees=[];w.houses=[];w.junk=[];w.drops=[]
 p.ammo=5
 fire(0,-1)
 assert.equal(p.ammo,4)
 assert.equal(p.shot.x,p.x)
 assert.equal(p.shot.y,p.y-102)
 fire(0,0)
 assert.equal(p.ammo,3)
 const hit={x:p.x+60,y:p.y,hp:3,cd:0},offAxis={x:p.x,y:p.y+35,hp:2,cd:0}
 w.z=[offAxis,hit]
 fire(1,0)
 assert.equal(hit.hp,2)
 assert.equal(offAxis.hp,2)
 w.trees=[{x:p.x+30,y:p.y}]
 fire(1,0)
 assert.equal(hit.hp,2)
 assert.ok(p.shot.x<p.x+31)
 assert.equal(p.ammo,1)
 fire(0,1)
 assert.equal(offAxis.hp,1)
 assert.equal(p.ammo,0)
 fire(0,1)
 assert.equal(offAxis.hp,1)
 Object.assign(offAxis,{x:p.x,y:p.y+13})
 fire(0,1)
 assert.ok(!w.z.includes(offAxis))
 call('leave',{code,token})
}
// Team members can pick up each other's investigation, without collecting twice.
{
 const a=call('create',{mode:'zone',nick:'Лиса'})
 const {code}=a,r=rooms.get(code),w=r.world,s=w.zone
 const hero=user=>r.members.get(user.token).p
 const send=(user,action)=>call('sync',{code,token:user.token,seq:r.members.get(user.token).seq+1,action})
 const visit=user=>Object.assign(hero(user),Zone.flightPoint(s))
 send(a,'flight:0');assert.equal(s.flight,0)
 send(a,'track:3');assert.equal(hero(a).track,3)
 visit(a);assert.equal(Zone.nearby(w,hero(a)).cmd,'amanda')
 send(a,'flight:0')
 assert.equal(s.flight,1)
 assert.ok(core.blocked(w,s.crash))
 assert.ok(!core.clearShot(w,{x:s.crash.x,y:s.crash.y-40},{x:s.crash.x,y:s.crash.y+24}))
 assert.ok(Zone.plan(w,{x:s.crash.x,y:s.crash.y+43},'house').blocked)
 const b=call('join',{code,nick:'Маяк'})
 assert.equal(b.zone.flight,1)
 send(b,'flight:1');assert.equal(s.flight,1)
 visit(b);assert.equal(Zone.nearby(w,hero(b)).cmd,'crash')
 send(b,'flight:1');assert.equal(s.flight,2)
 send(b,'flight:1');assert.equal(s.flight,2)
 visit(a);assert.equal(Zone.nearby(w,hero(a)).cmd,'beacon')
 send(a,'flight:2')
 assert.equal(s.flight,3)
 visit(b);visit(a)
 send(b,'flight:3');send(a,'flight:3')
 assert.equal(s.flight,4)
 assert.equal(s.stage,0)
 assert.equal(s.stock.wire,2)
 assert.equal(s.stock.metal,4)
 for(const user of [a,b]){
  assert.equal(hero(user).points,2)
  assert.equal(hero(user).track,-1)
  call('leave',{code,token:user.token})
 }
}
{
 const old=Zone.generate(4321),s=old.zone
 const camp={...s.crash,base:true,loot:[]}
 old.houses.push(camp)
 for(const k of ['flight','radioPost','crash','beacon'])delete s[k]
 Zone.restore(old)
 assert.equal(s.flight,0)
 assert.ok(core.dist(camp,s.crash)>120)
 s.flight=2
 const saved=JSON.parse(JSON.stringify(old))
 Zone.restore(saved)
 assert.equal(saved.zone.flight,2)
 assert.deepEqual(saved.zone.beacon,s.beacon)
}
console.log('Патч 1.2.2f проверен. Свободный огонь, укрытия, задание Аманды, старый лагерь и общая награда.')

// Seven independent routines. Tim stays in the clinic and its entrance stays put.
{
 const w=core.generateWorld(3872)
 core.beginChapter(w)
 const ids=[0,1,3],visits=ids.map(()=>new Set())
 for(let n=0;n<450;n++){
  core.chapterTick(w,[w.p],.05)
  ids.forEach((i,k)=>{
   const a=core.chapterSite(w,i)
   assert.ok(!core.blocked(w,a,i!==1))
   if(i===1)assert.ok(core.inside(a,w.houses[4],-4))
   visits[k].add(a.job)
  })
 }
 for(const v of visits)assert.ok(v.has('walk')&&v.size>=3)
 const a=core.chapterSite(w,0)
 Object.assign(w.p,{x:a.x,y:a.y+8})
 core.chapterTick(w,[w.p],.05,[{id:0,p:w.p}])
 assert.equal(core.dist(core.chapterSite(w,0),a),0)
 assert.ok(core.chapterAction(w,w.p,'0:next'))
}
// Old saves gain residents without changing quests. Watering happens once per visit.
{
 const w=Zone.generate(1234),s=w.zone
 w.z=[];w.drops=[];w.trees=[];w.junk=[]
 s.flight=2
 delete s.workers
 Zone.restore(w)
 assert.equal(s.flight,2)
 const bed={x:1350,y:1035,growth:0}
 s.beds.push(bed);s.gen={x:1100,y:1080}
 const tick=()=>Zone.tick(w,[{p:w.p,input:{},notify(){}}],.05)
 const duties=s.workers.map(()=>new Set())
 let watering=0,checked=false
 for(let n=0;n<550;n++){
  const before=bed.growth
  tick()
  s.workers.forEach((a,i)=>{
   assert.ok(!core.blocked(w,a,true))
   duties[i].add(a.job)
  })
  const [,yan,ruta]=s.workers
  if(yan.job==='repair'&&core.dist(yan,s.gen)<25)checked=true
  if(bed.growth>before+1){
   assert.equal(ruta.job,'water')
   assert.ok(core.dist(ruta,bed)<25)
   assert.ok(Math.abs((bed.growth-before)-5.05)<1e-5)
   watering++
  }
 }
 assert.ok(checked&&watering>=1&&watering<=2)
 for(const d of duties)assert.ok(d.has('walk')&&d.size>=3)
 const pos=structuredClone(s.workers)
 Zone.restore(w)
 assert.deepEqual(s.workers,pos)
 assert.equal(s.stage,0)
}
// A moving marker follows Amanda even for a late arrival. Only nearby players can pause her.
{
 const a=call('create',{mode:'zone',nick:'Луч'}),code=a.code
 const r=rooms.get(code),w=r.world,s=w.zone
 const p=r.members.get(a.token).p
 const advance=()=>step(r,1/30,Date.now())
 const sync=(user,extra={})=>call('sync',{code,token:user.token,...extra})
 sync(a,{talk:3})
 for(let i=0;i<55;i++)advance()
 assert.ok(core.dist(Zone.flightPoint(s),s.radioPost)>30)
 sync(a,{seq:1,action:'flight:0'})
 assert.equal(s.flight,0)
 const b=call('join',{code,nick:'Связист'})
 assert.deepEqual(b.zone.workers,s.workers)
 const o=Zone.flightPoint(s)
 Object.assign(p,{x:o.x,y:o.y+7})
 assert.equal(Zone.nearby(w,p).cmd,'amanda')
 const coords={x:o.x,y:o.y}
 for(let i=0;i<120;i++){sync(a,{talk:3});advance()}
 assert.ok(sync(b).zone.workers[3].talking)
 assert.equal(core.dist(o,coords),0)
 sync(a,{seq:2,action:'flight:0'})
 assert.equal(s.flight,1)
 for(let i=0;i<120;i++)advance()
 assert.ok(core.dist(o,coords)>5)
 for(const user of [a,b])call('leave',{code,token:user.token})
}
// Walk around a fence and reject construction on a moving worker.
{
 const w=Zone.generate(7),s=w.zone
 w.trees=[];w.junk=[];w.z=[]
 s.fences=[{x:1050,y:1100}]
 const a=core.Crew.actor({x:1000,y:1100})
 const route=[{x:1100,y:1100,job:'watch',seconds:2}]
 for(let i=0;i<170&&a.job==='walk';i++){
  const prev={...a}
  core.Crew.step(w,a,route,.05)
  assert.ok(core.dist(a,prev)<=1&&!core.blocked(w,a,true))
 }
 assert.equal(a.job,'watch')
 assert.equal(a.x,1100)
 s.workers[0].x=970;s.workers[0].y=970
 assert.equal(Zone.plan(w,{x:970,y:1013},'house').blocked,true)
}
console.log('Проверены маршруты семи NPC, обход забора, полив, карта, сохранения и остановка для разговора в сети.')
