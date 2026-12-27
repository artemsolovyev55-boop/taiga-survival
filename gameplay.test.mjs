import assert from 'node:assert/strict'
import {test} from 'node:test'
import core from './core.js'
import Zone from './zone.js'
import Arena from './arena.js'
import rooms from './rooms.js'

function game(mode){
 let id=0
 const server=rooms(core,Zone,{randomInt:()=>123456,tokenHex:()=>String(++id)})
 const {code,token}=server.handle({op:'create',mode,nick:'Лис'})
 const r=server.rooms.get(code),w=r.world,m=r.members.get(token),p=m.p
 w.z=[]
 const sync=d=>server.handle({op:'sync',code,token,...d})
 const tick=(n=1)=>{for(let i=0;i<n;i++)server.step(r,1/30,Date.now())}
 return {w,p,m,sync,tick,r,server}
}
for(const mode of ['arena','story','survival','mission','zone']){
 test(mode+' · короткое нажатие переживает следующий пакет и срабатывает один раз',()=>{
  const {p,sync,tick}=game(mode)
  const ammo=p.ammo
  p.cd=.09
  sync({fire:true,tap:true,ay:1})
  sync({x:1})
  tick(4)
  assert.equal(p.ammo,ammo-1)
  assert.ok(p.shot.y>p.y)
  tick(14)
  assert.equal(p.ammo,ammo-1)
 })
}
test('Ангар · граната использует новый прицел и сохраняет направление у границы',()=>{
 const {w,p,sync}=game('arena')
 Object.assign(p,{x:700,y:120,lookX:0,lookY:-1})
 sync({action:'grenade',seq:1,ax:1,ay:1})
 const b=w.bombs[0]
 assert.ok(b.x>p.x&&b.x<=716)
 assert.ok(Math.abs((b.x-p.x)-(b.y-p.y))<.001)
})
test('Ангар · игрок не стреляет после возрождения из старого нажатия',()=>{
 const {w,p,m,sync,tick}=game('arena')
 p.hp=0;m.respawn=w.time+.02
 sync({fire:true,tap:true,ay:1})
 tick(3)
 assert.equal(p.ammo,14)
 assert.ok(p.shield>w.time)
})
test('Ангар · после победного попадания остальные игроки не тратят боезапас',()=>{
 const {w,p,sync,tick,server,r}=game('arena')
 const other=server.handle({op:'join',code:r.code,nick:'Сова'})
 const third=server.handle({op:'join',code:r.code,nick:'Тигр'})
 const q=r.members.get(other.token).p,a=r.members.get(third.token).p
 Object.assign(p,{x:120,y:25,score:Arena.goal-1,shield:0})
 Object.assign(q,{x:120,y:70,shield:0,hp:1})
 server.handle({op:'sync',code:r.code,token:third.token,fire:true})
 sync({fire:true,ay:1})
 tick()
 assert.equal(r.winner,p.nick)
 assert.equal(a.ammo,14)
})
for(const mode of ['survival','zone']){
 test(mode+' · после смены дня под палаткой не вырастает дерево',()=>{
  const {w,p,tick}=game(mode)
  const tree=w.trees.find(t=>!t.removed)
  tree.cut=true
  core.Winter.init(w).camps.push({type:'tent',x:tree.x,y:tree.y})
  if(w.zone)w.zone.clock=239.99
  else w.time=99.99
  tick()
  assert.ok(tree.cut||tree.removed)
 })
}
test('Выживание · обновление припасов не дублирует старые предметы',()=>{
 const {w,tick}=game('survival')
 const count=w.houses.map(h=>h.loot.length)
 w.time=99.99;tick()
 assert.deepEqual(w.houses.map(h=>h.loot.length),count)
})
test('Ангар · 16 игроков, 90 секунд движения и боя без прохода сквозь контейнеры',()=>{
 const {server,r,w}=game('arena')
 const rand=core.random(173)
 for(let i=2;i<=16;i++){
  const joined=server.handle({op:'join',code:r.code,nick:'Боец'+i})
  assert.equal(joined.players.length,i)
 }
 const players=[...r.members.values()].map(m=>m.p)
 assert.equal(new Set(players.map(p=>p.x+','+p.y)).size,16)
 let frames=0,kills=0
 for(;frames<2700&&r.state==='play';frames++){
  if(frames%12===0)for(const [token,m] of r.members){
   const angle=rand()*Math.PI*2
   const cmd={op:'sync',code:r.code,token,x:Math.cos(angle),y:Math.sin(angle),fire:true}
   if(m.p.grenades&&rand()<.04)Object.assign(cmd,{action:'grenade',seq:m.seq+1})
   server.handle(cmd)
  }
  server.step(r,1/30,Date.now())
  for(const p of [...players,...w.z]){
   assert.ok(p.x>=6&&p.x<=714&&p.y>=6&&p.y<=714)
   assert.ok(!core.blocked(w,p))
   assert.ok(p.hp>=0&&Number.isFinite(p.hp))
  }
  for(const p of players)assert.ok(p.ammo>=0&&p.grenades>=0)
  kills=players.reduce((sum,p)=>sum+p.score,0)
 }
 assert.ok(frames===2700||r.winner)
 assert.ok(kills>0)
})
test('Ангар · запоздалый выстрел отменяется, удержание огня всё ещё работает',()=>{
 const {p,sync,m,r,server}=game('arena')
 p.cd=.3
 sync({fire:true,tap:true})
 const t=m.seen
 for(let i=1;i<=12;i++)server.step(r,1/30,t+i*1000/30)
 assert.equal(p.ammo,14)
 sync({fire:true})
 for(let i=0;i<12;i++)server.step(r,1/30,m.seen+i*1000/30)
 assert.equal(p.ammo,12)
})

test('Ангар · ручной прицел не корректирует попадание за угол контейнера',()=>{
 const {server,r,w,p,sync,tick}=game('arena')
 const guest=server.handle({op:'join',code:r.code,nick:'Друг'})
 const q=r.members.get(guest.token).p
 Object.assign(p,{x:15,y:35,shield:0})
 Object.assign(q,{x:105,y:40,shield:0})
 assert.ok(Arena.visible(w,p,q))
 sync({fire:true,tap:true,ax:1,ay:12/90});tick()
 assert.equal(q.hp,100)
 assert.ok(p.shot.x<90)
 p.cd=0
 sync({fire:true,tap:true,ax:1,ay:5/90});tick()
 assert.equal(q.hp,74)
})
test('Ручной прицел · рядом с краем забора пуля не обходит препятствие',()=>{
 const w=Zone.generate(19),p=w.p
 w.zone.fences=[{x:1240,y:1215}]
 const z={x:1280,y:1200,hp:2}
 w.z=[z]
 assert.ok(core.clearShot(w,p,z))
 core.fireWeapon(w,p,{fire:true,ax:1,ay:6.9/80})
 assert.equal(z.hp,2)
 assert.ok(p.shot.x<1265)
 p.cd=0
 core.fireWeapon(w,p,{fire:true,ax:1,ay:0})
 assert.equal(z.hp,1)
})
test('Сеть · место занято до конца минуты, возврат сохраняет счёт и умения',()=>{
 const {server,r,sync}=game('arena')
 const code=r.code
 r.limit=2
 const b=server.handle({op:'join',code,nick:'Сова'}),m=r.members.get(b.token)
 m.p.score=5;m.p.perks.run=2;m.seen-=12000
 const snapshot=sync({})
 assert.equal(snapshot.players.length,1)
 assert.equal(snapshot.occupied,2)
 assert.ok(server.handle({op:'join',code,nick:'Друг'}).error)
 const back=server.handle({op:'sync',code,token:b.token})
 assert.equal(back.players.length,2)
 assert.equal(back.players[1].score,5)
 assert.equal(back.players[1].perks.run,2)
 m.seen-=61000;server.tick()
 assert.equal(sync({}).occupied,1)
 assert.ok(server.handle({op:'join',code,nick:'Друг'}).token)
})
test('Свалка · зрелая грядка из старого сохранения даёт овощи без бонуса',()=>{
 const w=Zone.generate(19)
 w.zone.beds.push({x:1200,y:1215,growth:60})
 Zone.restore(w)
 Zone.action(w,w.p,'harvest:0')
 assert.equal(w.p.veg,3)
 assert.equal(w.p.seeds,5)
 assert.equal(w.zone.harvest,1)
 const restored=JSON.parse(JSON.stringify(w))
 Zone.restore(restored)
 assert.equal(restored.p.veg,3)
})
test('Свалка · полный рюкзак не блокирует подбор общих материалов рядом',()=>{
 const {w,p,tick}=game('zone')
 p.cans=7
 assert.equal(core.Field.load(p),core.Field.capacity(p))
 const food={x:p.x,y:p.y,k:'cans',q:1},metal={x:p.x+5,y:p.y,k:'metal',q:2}
 w.drops=[food,metal]
 tick(2)
 assert.ok(!food.used)
 assert.ok(metal.used)
 assert.equal(w.zone.stock.metal,2)
 assert.equal(p.cans,7)
})
test('Сундук · при полном рюкзаке патроны дополняют неполную стопку',()=>{
 const {w,p,sync}=game('survival')
 const chest={ammo:10}
 w.houses.push({x:p.x,y:p.y,base:true,loot:[],chest})
 Object.assign(p,{ammo:22,cans:9})
 assert.equal(core.Field.load(p),12)
 sync({action:'take:ammo',seq:1})
 assert.equal(p.ammo,24)
 assert.equal(chest.ammo,8)
 sync({action:'take:ammo',seq:2})
 assert.equal(p.ammo,24)
 assert.equal(chest.ammo,8)
})

test('Выживание · четверо друзей появляются в одной комнате, каждый на своём месте',()=>{
 const {server,r,w,p}=game('survival')
 const h={x:600,y:600,base:true,chest:{ammo:0,cans:0,kits:0,scrap:0},loot:[]}
 w.houses.push(h)
 p.y+=14
 const team=[p]
 for(const nick of ['Лада','Вера','Ян']){
  const joined=server.handle({op:'join',nick,code:r.code})
  const q=r.members.get(joined.token).p
  assert.ok(core.inside(q,h)&&!core.blocked(w,q))
  assert.ok(team.every(o=>core.dist(o,q)>12))
  team.push(q)
 }
})
test('Ангар · игрок с палкой оставляет вторую на полу для соперника',()=>{
 const {p,w,tick}=game('arena')
 const stick=w.loot.find(o=>o.kind==='stick')
 Object.assign(p,{x:stick.x,y:stick.y,stick:true})
 tick()
 assert.equal(stick.until,undefined)
 p.stick=false
 tick()
 assert.ok(p.stick&&stick.until>w.time)
})
test('Ангар · на пятом уровне за победу не обещают лишний опыт',()=>{
 const {p,w,m,sync,tick}=game('arena')
 Object.assign(p,{level:5,x:120,y:20,xp:0})
 w.z.push({x:120,y:63,hp:1,cd:0})
 sync({fire:true,tap:true,ay:1})
 tick()
 assert.equal(w.z.length,0)
 assert.equal(p.xp,0)
 assert.doesNotMatch(m.message,/XP/)
})

test('Статус · онлайн исключает отключённых игроков и завершённые раунды',()=>{
 const {server,r,m}=game('arena')
 const code=r.code
 const friend=server.handle({op:'join',nick:'Лада',code})
 const now=Date.now()
 const stats=()=>server.activity(now)
 assert.deepEqual(stats(),{rooms:1,activeRooms:1,players:2})
 m.seen=now-10000
 assert.deepEqual(stats(),{rooms:1,activeRooms:1,players:1})
 r.members.get(friend.token).seen=now-15000
 assert.deepEqual(stats(),{rooms:1,activeRooms:0,players:0})
 server.handle({op:'sync',code,token:friend.token})
 assert.equal(stats().players,1)
 r.state='won'
 assert.deepEqual(stats(),{rooms:1,activeRooms:0,players:0})
})
